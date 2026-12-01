# Test case kataloğu

Kaynak: `tests/cases.json`. Güncellemek için `npm run test:catalog` kullanın. Bu dosya otomatik üretilir.

Katalog: **55 case**; 33 otomatik eşleme, 7 manuel, 15 blokeli. Bunlar test geçiş sayıları değildir.

Bir case, koşum raporunda o dosyadaki ilgili test olayları bulunmadan PASSED sayılmaz. Beklenen sonuç bir başarı iddiası değildir. Alt testler Node test sayısına ayrıca girer; case sayısı ile aynı değildir.

P0: sipariş/veri/yetki bütünlüğü; P1: temel işlev ve operasyon; P2: sunum/kullanılabilirlik. Gereksinim kimlikleri `docs/WEB_SECURITY_STANDARD.md` bölüm ve madde sırasına bağlıdır. `PLAN-FRAUD` sonraki aşama için önerilen kabul sözleşmesidir.

| ID | Öncelik | Başlık | Yöntem |
| --- | --- | --- | --- |
| [TC-CAT-001](#tc-cat-001) | P1 | Taslak, çok dilli yayın ve benzersiz SKU | Otomatik |
| [TC-CAT-002](#tc-cat-002) | P0 | Eski sürüm numarası güncel stok/fiyatı ezemez | Otomatik |
| [TC-CAT-003](#tc-cat-003) | P1 | Kalıcılık ve arşivlenen ürünü katalogdan çıkarma | Otomatik |
| [TC-CART-001](#tc-cart-001) | P1 | Eski veya stok dışı sepetin güvenli yenilenmesi | Otomatik |
| [TC-ORD-001](#tc-ord-001) | P0 | Boş sepet, sahte fiyat ve yetersiz stok | Otomatik |
| [TC-ORD-002](#tc-ord-002) | P0 | Sipariş tekrarı ve farklı içerikle anahtar kullanımı | Otomatik |
| [TC-ORD-003](#tc-ord-003) | P0 | İptalde stok iadesi ve eski fişin korunması | Otomatik |
| [TC-ORD-004](#tc-ord-004) | P0 | Son stok için iki eşzamanlı sipariş | Otomatik |
| [TC-AUTH-001](#tc-auth-001) | P0 | MFA zorunluluğu, kod tekrarı ve oturum yenileme | Otomatik |
| [TC-SEC-001](#tc-sec-001) | P0 | Misafir siparişi izolasyonu ve çıkış | Otomatik |
| [TC-SEC-002](#tc-sec-002) | P0 | Origin, gövde biçimi ve parola deneme sınırı | Otomatik |
| [TC-SEC-003](#tc-sec-003) | P0 | HTTPS zorunluluğu, vekil güveni ve üretim sipariş engeli | Otomatik |
| [TC-SEC-004](#tc-sec-004) | P0 | Rol matrisi ve değiştirilemeyen denetim kaydı | Otomatik |
| [TC-SEC-005](#tc-sec-005) | P0 | Parola özeti ve bağımsız TOTP test vektörleri | Otomatik |
| [TC-OPS-001](#tc-ops-001) | P0 | Yedekten yeni dizine veri ve görsel geri dönüşü | Otomatik |
| [TC-I18N-001](#tc-i18n-001) | P1 | Dil değişse de para birimi TRY kalır | Otomatik |
| [TC-I18N-002](#tc-i18n-002) | P1 | Üç dilde temel ekranların statik üretilmesi | Otomatik |
| [TC-UX-001](#tc-ux-001) | P1 | Fotoğrafı olmayan varyant başka renk görselini kullanmaz | Otomatik |
| [TC-ORD-010](#tc-ord-010) | P0 | Adet sınırları ve yanlış veri tipleri | Otomatik |
| [TC-ORD-011](#tc-ord-011) | P0 | Başka ürüne ait varyant kimliği | Otomatik |
| [TC-ORD-012](#tc-ord-012) | P0 | Stok yazımından sonra hata ve tam geri alma | Otomatik |
| [TC-ORD-013](#tc-ord-013) | P0 | Aynı anahtarla eşzamanlı tekrarlar | Otomatik |
| [TC-ORD-014](#tc-ord-014) | P0 | İptal edilen siparişi fiyat değişiminden sonra tekrar gönderme | Otomatik |
| [TC-ORD-015](#tc-ord-015) | P0 | Geçersiz sipariş durum geçişleri matrisi | Otomatik |
| [TC-SEC-010](#tc-sec-010) | P0 | SQL benzeri girişle yetki veya fiş verisi alınamaz | Otomatik |
| [TC-SEC-011](#tc-sec-011) | P0 | Ek rol, kart ve prototype alanlarının ayıklanması | Otomatik |
| [TC-AUTH-010](#tc-auth-010) | P0 | İlk yönetici kurulumunda eşzamanlı yarış | Otomatik |
| [TC-AUTH-011](#tc-auth-011) | P0 | Eski parola özetinin güvenli yükseltilmesi | Otomatik |
| [TC-AUTH-012](#tc-auth-012) | P0 | İki MFA ön oturumunda aynı kodla yarış | Otomatik |
| [TC-AUTH-013](#tc-auth-013) | P0 | Süresi dolmuş tam yönetici oturumu | Otomatik |
| [TC-UPL-010](#tc-upl-010) | P1 | Geçersiz dosya yüklemeleri iz bırakmaz | Otomatik |
| [TC-AUD-010](#tc-aud-010) | P0 | Audit yazımı başarısızsa ürün değişimi de geri alınır | Otomatik |
| [TC-OPS-010](#tc-ops-010) | P0 | Eksik veya bozuk yedeğin geri dönüşü reddedilir | Otomatik |
| [TC-MAN-001](#tc-man-001) | P1 | Mobil demo satın alma, yenileme ve çıkış | Manuel — yürütme kanıtı bekliyor |
| [TC-MAN-002](#tc-man-002) | P1 | Modal klavye odağı ve Escape | Manuel — yürütme kanıtı bekliyor |
| [TC-MAN-003](#tc-man-003) | P1 | Dil değişiminde sepet ve tutar korunması | Manuel — yürütme kanıtı bekliyor |
| [TC-MAN-004](#tc-man-004) | P0 | Yönetici MFA kurulum ve yeniden giriş kullanıcı akışı | Manuel — yürütme kanıtı bekliyor |
| [TC-MAN-005](#tc-man-005) | P0 | Sipariş yanıtı kaybolduğunda güvenli tekrar | Manuel — yürütme kanıtı bekliyor |
| [TC-MAN-006](#tc-man-006) | P1 | Erişilebilirlik kabul matrisi | Manuel — yürütme kanıtı bekliyor |
| [TC-MAN-007](#tc-man-007) | P0 | Güvenilmeyen ürün metninin tarayıcıda düz metin gösterimi | Manuel — yürütme kanıtı bekliyor |
| [TC-PAY-001](#tc-pay-001) | P0 | Sahte, tekrarlanan ve sırası bozuk ödeme bildirimleri | Blokeli — ön koşul eksik |
| [TC-PAY-002](#tc-pay-002) | P0 | Başarısız, bekleyen, iptal ve iade yaşam döngüsü | Blokeli — ön koşul eksik |
| [TC-PAY-003](#tc-pay-003) | P0 | Mobil sağlayıcı ödeme ve 3DS dönüşü | Blokeli — ön koşul eksik |
| [TC-OPS-020](#tc-ops-020) | P0 | Şifreli dış yedek, alarm ve kurtarma provası | Blokeli — ön koşul eksik |
| [TC-LEGAL-001](#tc-legal-001) | P0 | İşletme, sözleşme, çerez ve veri sahibi süreçleri | Blokeli — ön koşul eksik |
| [TC-FRD-001](#tc-frd-001) | P0 | Ödeme olayının eksiksiz ve tekil dışa aktarımı | Blokeli — ön koşul eksik |
| [TC-FRD-002](#tc-frd-002) | P0 | İşlem zamanı özelliklerinde geleceğe bakma engeli | Blokeli — ön koşul eksik |
| [TC-FRD-003](#tc-frd-003) | P0 | TRY tutarı ile EUR maliyet varsayımını karıştırmama | Blokeli — ön koşul eksik |
| [TC-FRD-004](#tc-frd-004) | P0 | Model sürümü ve kararın tekrar üretilebilirliği | Blokeli — ön koşul eksik |
| [TC-FRD-005](#tc-frd-005) | P0 | Zaman aşımı ve karar servisi kesintisi | Blokeli — ön koşul eksik |
| [TC-FRD-006](#tc-frd-006) | P0 | Eğitim, kalibrasyon, eşik ve test ayrımı | Blokeli — ön koşul eksik |
| [TC-FRD-007](#tc-frd-007) | P0 | Risk kararı ile doğrulanmış fraud etiketini ayırma | Blokeli — ön koşul eksik |
| [TC-FRD-008](#tc-frd-008) | P1 | Metrikler ve finansal maliyet kabulü | Blokeli — ön koşul eksik |
| [TC-FRD-009](#tc-frd-009) | P0 | Yeni müşteri ve eksik özellik davranışı | Blokeli — ön koşul eksik |
| [TC-FRD-010](#tc-frd-010) | P0 | Dil veya teslimat adresinden geçersiz risk türetmeme | Blokeli — ön koşul eksik |

<a id="tc-cat-001"></a>

## TC-CAT-001 — Taslak, çok dilli yayın ve benzersiz SKU

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 5.2, 8.3

**Ön koşullar:**

- Geçici katalog ve MFA doğrulanmış yönetici.

**Test verisi:**

- TR/EN/DE metinli yeni ürün; aynı SKU ile ikinci ürün.

**Adımlar:**

1. Ürünü taslak kaydedin ve açık katalogda arayın.
2. Aynı SKU ile ikinci ürün oluşturmayı deneyin.
3. İlk ürünü yayınlayıp çeviri ve varyant stoklarını okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Taslak açık katalogda bulunmaz; SKU tekrarı 409 döner.
- Yayınlanan ürün ve çevirileri API'de doğru görünür.

**Otomasyon:** `server/commerce.test.mjs` — `draft entry, multilingual text, SKU conflicts and publish workflow`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-cat-002"></a>

## TC-CAT-002 — Eski sürüm numarası güncel stok/fiyatı ezemez

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.6, 8.3

**Ön koşullar:**

- Ürün güncellenmiş; istemcide eski version değeri var.

**Test verisi:**

- Güncel version değerinden bir küçük version içeren düzenleme.

**Adımlar:**

1. Ürünün güncel sürümünü okuyun.
2. Eski version ile PUT gönderin.
3. Son kaydı yeniden okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- 409 VERSION_CONFLICT; yeni stok/fiyat eski form ile değişmez.

**Otomasyon:** `server/commerce.test.mjs` — `draft entry, multilingual text, SKU conflicts and publish workflow`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-cat-003"></a>

## TC-CAT-003 — Kalıcılık ve arşivlenen ürünü katalogdan çıkarma

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 5.2, 8.1

**Ön koşullar:**

- Dosya tabanlı geçici SQLite; kayıtlı ürün ve sipariş.

**Test verisi:**

- Yeniden açılan Store bağlantısı ve archived ürün durumu.

**Adımlar:**

1. Aynı test veritabanını ikinci Store bağlantısıyla okuyun.
2. Ürünü arşivleyin.
3. Açık kataloğu okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Ürün ve sipariş kalır; başlangıç kataloğu tekrar eklenmez.
- Arşivlenen ürün açık katalogdan çıkar.

**Otomasyon:** `server/commerce.test.mjs` — `persistent data survives reopening and archived products leave the storefront`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-cart-001"></a>

## TC-CART-001 — Eski veya stok dışı sepetin güvenli yenilenmesi

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 4.6, 6.2

**Ön koşullar:**

- Tarayıcı sepeti ve yeni katalog farklı stok/fiyat içeriyor.

**Test verisi:**

- Eski renk adı, güncel varyant kimliği, stok dışı kalem, stoktan fazla adet.

**Adımlar:**

1. Eski sepeti güncel katalogla eşleştirin.
2. Satış dışı varyantları ve adet sınırlarını kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Mevcut varyant kimliği/fiyatı kullanılır; bulunmayan kalemler çıkarılır ve adet stok sınırını aşmaz.

**Otomasyon:** `src/utils/cart.test.ts` — `legacy cart colors resolve to current variant IDs and current prices`; `cart refresh removes unavailable variants and respects current stock limits`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-001"></a>

## TC-ORD-001 — Boş sepet, sahte fiyat ve yetersiz stok

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.3, 11.2

**Ön koşullar:**

- Aktif ürün ve iki adet stok.

**Test verisi:**

- Boş kalem listesi; yanlış fiyat; stoktan fazla ve yinelenen varyant.

**Adımlar:**

1. Her geçersiz sepeti yeni işlem anahtarıyla POST edin.
2. Sipariş sayısını ve stoğu kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- 400/409 ile reddedilir; sipariş oluşmaz ve stok değişmez.

**Otomasyon:** `server/commerce.test.mjs` — `database remains authoritative for price and stock; empty orders are rejected`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-002"></a>

## TC-ORD-002 — Sipariş tekrarı ve farklı içerikle anahtar kullanımı

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.5, 11.3

**Ön koşullar:**

- Geçerli misafir oturumu ve yeterli stok; gerçek ödeme sağlayıcısı yok.

**Test verisi:**

- Aynı istek anahtarıyla aynı gövde; daha sonra değiştirilmiş müşteri adı.

**Adımlar:**

1. Siparişi oluşturun.
2. Aynı isteği tekrarlayın; ardından aynı anahtarla farklı içerik gönderin.
3. Sipariş, demo ödeme ve stok sayılarını kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Aynı istekte aynı sipariş döner; değişmiş istekte 409 olur.
- Yalnızca bir sipariş/demo ödeme ve bir stok düşümü bulunur. Bu gerçek webhook/tahsilat testi değildir.

**Otomasyon:** `server/commerce.test.mjs` — `order and stock commit together; retries cannot create duplicate orders`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-003"></a>

## TC-ORD-003 — İptalde stok iadesi ve eski fişin korunması

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.7, 4.8, 5.5

**Ön koşullar:**

- Hazırlanıyor durumunda demo sipariş ve yetkili yönetici.

**Test verisi:**

- İki iptal isteği; sonradan değiştirilen ürün adı/fiyatı.

**Adımlar:**

1. Siparişi iptal edin; iptali tekrarlayın.
2. Ürünün adını/fiyatını düzenleyin.
3. Eski fişi ve stoğu okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Stok tek kez geri eklenir; ikinci iptal reddedilir.
- Fişte satın alma anındaki metin ve fiyat korunur.

**Otomasyon:** `server/commerce.test.mjs` — `cancellation restores stock once and product edits preserve old receipts`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-004"></a>

## TC-ORD-004 — Son stok için iki eşzamanlı sipariş

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.6

**Ön koşullar:**

- Bir adet stok, iki bağımsız misafir oturumu.

**Test verisi:**

- Farklı işlem anahtarlarıyla aynı ürün/adet.

**Adımlar:**

1. İki POST isteğini eşzamanlı başlatın.
2. Yanıtları, son stoğu ve sipariş sayısını karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Bir 201 ve bir 409 döner; stok sıfır, sipariş sayısı birdir. Bu tek Node süreci/SQLite testi, dağıtık yük testi değildir.

**Otomasyon:** `server/security.test.mjs` — `simultaneous requests cannot sell the last item twice`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-auth-001"></a>

## TC-AUTH-001 — MFA zorunluluğu, kod tekrarı ve oturum yenileme

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.6, 11.4

**Ön koşullar:**

- TOTP kurulmuş test yöneticisi; parola ile yeni ön oturum.

**Test verisi:**

- Daha önce kullanılan kod, sonraki geçerli zaman adımı, süresi dolmuş ön oturum.

**Adımlar:**

1. MFA öncesinde tüm hassas yönetim yollarını çağırın.
2. Kullanılmış ve sonra geçerli kodu gönderin.
3. Çıkış/giriş yapıp kodu tekrarlayın; ön oturumu süre dışı bırakın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- MFA öncesi yönetim reddedilir; kod tekrar kullanılamaz.
- Doğrulamada çerez değişir; eski ve süresi dolmuş oturum çalışmaz.

**Otomasyon:** `server/security.test.mjs` — `MFA challenges cannot administer, expire, rotate cookies and reject a reused TOTP`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-001"></a>

## TC-SEC-001 — Misafir siparişi izolasyonu ve çıkış

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.5, 2.7, 11.1

**Ön koşullar:**

- Birbirinden bağımsız iki çerez kavanozu; aynı test iletişim bilgileri kullanılsa da ayrı oturumlar.

**Test verisi:**

- A oturumunun sipariş kimliği/işlem anahtarı, B oturumu, eski bearer anahtarı.

**Adımlar:**

1. A ile sipariş oluşturun; B ile kimliği/anahtarı kullanın.
2. A oturumunu süre dışı bırakın.
3. B ile sipariş verip çıkış yapın; eski çerezle tekrar okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- B, A'nın fişini okuyamaz; bearer kabul edilmez; oturum sona erince erişim kapanır.
- API erişim anahtarı döndürmez; çıkış sipariş kaydını silmez.

**Otomasyon:** `server/security.test.mjs` — `guest sessions isolate receipts, replay keys and expiry without browser-readable tokens`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-002"></a>

## TC-SEC-002 — Origin, gövde biçimi ve parola deneme sınırı

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 1.5, 2.3

**Ön koşullar:**

- Yeni test sunucusu; hız sınırı sayacı boş.

**Test verisi:**

- Saldırgan Origin, cross-site Fetch-Metadata, text/plain, array/null JSON ve dokuz başarısız giriş.

**Adımlar:**

1. Farklı kaynak ve hatalı biçimlerle yazma isteği gönderin.
2. Geçersiz parolayla sınırı aşın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Kaynak 403, biçim 400/415 döner; fazla denemede 429 ve Retry-After vardır.

**Otomasyon:** `server/security.test.mjs` — `cross-site writes, malformed bodies and password guessing are rejected`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-003"></a>

## TC-SEC-003 — HTTPS zorunluluğu, vekil güveni ve üretim sipariş engeli

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 1.1, 1.2, 9.4

**Ön koşullar:**

- Üretim modu uygulama fixture'ı; ayrı test anahtarı; güvenilen ve güvenilmeyen vekil yapılandırmaları.

**Test verisi:**

- HTTP GET/POST; X-Forwarded-Proto=https; demo sipariş.

**Adımlar:**

1. Güvensiz GET/POST gönderin.
2. Güvenilen vekil başlığıyla yanıt ve çerez başlıklarını okuyun.
3. Üretimde demo sipariş deneyin; güvenilmeyen başlığı ayrı fixture'da deneyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- GET 308, güvensiz yazma 400, demo sipariş 503; Secure ve güvenlik başlıkları vardır.
- Güvenilmeyen forwarding başlığı HTTPS sayılmaz. Gerçek TLS sertifikası/ağ geçidi bu testte kurulmaz.

**Otomasyon:** `server/security.test.mjs` — `HTTPS, proxy trust, cookies and production checkout fail closed`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-004"></a>

## TC-SEC-004 — Rol matrisi ve değiştirilemeyen denetim kaydı

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 8.1, 8.2, 11.4

**Ön koşullar:**

- MFA doğrulanmış yönetici ve demo sipariş; roller fixture veritabanında atanır.

**Test verisi:**

- catalog, fulfillment, owner, viewer rolleri.

**Adımlar:**

1. Her rolle ürün/sipariş/iptal/audit API'lerini çağırın.
2. İzinli sevkiyat güncellemesini yapıp audit kaydını okuyun.
3. Audit satırını değiştirme/silme ve başarısız işlem denemesi yapın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Rol dışı işlemler 403; izinli işlem actor/hedef/durumla kaydedilir.
- Audit değişikliği/silinmesi reddedilir; başarısız işlem audit satırı eklemez.

**Otomasyon:** `server/security.test.mjs` — `roles are checked on every request and audit rows commit with changes`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-005"></a>

## TC-SEC-005 — Parola özeti ve bağımsız TOTP test vektörleri

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.1, 2.6

**Ön koşullar:**

- Node crypto; gerçek kullanıcı sırrı kullanılmaz.

**Test verisi:**

- Kurgu parola, farklı salt, eski scrypt özeti ve RFC 6238 SHA-1 test vektörleri.

**Adımlar:**

1. Aynı parolayı iki kez özetleyin ve doğru/yanlış parola ile doğrulayın.
2. Eski scrypt özetini doğrulayın; bilinen TOTP çıktılarıyla karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Salt nedeniyle özetler farklıdır; doğru parola geçer, yanlış parola geçmez.
- TOTP bilinen vektörlere uyar; yalnızca uygulamanın kendi doğrulayıcısıyla karşılaştırılmaz.

**Otomasyon:** `server/security.test.mjs` — `Argon2id hashes are salted and verify legacy scrypt for migration`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ops-001"></a>

## TC-OPS-001 — Yedekten yeni dizine veri ve görsel geri dönüşü

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 7.5, 9.5, 11.8

**Ön koşullar:**

- Geçici SQLite; sipariş, stok, demo ödeme, audit ve görsel var.

**Test verisi:**

- Tutarlı yedek ve var olmayan geri dönüş dizini.

**Adımlar:**

1. Yedek komutunu çalıştırın.
2. Yeni dizine restore edin; ikinci kez aynı hedefe yazmayı deneyin.
3. Fiş, stok, ödeme, audit ve görsel baytlarını karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Tüm veriler korunur; mevcut hedefin üzerine yazılmaz.
- MFA anahtarı ayrı yedeklenir; bu test anahtar kurtarma veya gerçek RPO/RTO provası değildir.

**Otomasyon:** `server/commerce.test.mjs` — `backup preserves the database and uploaded image files`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-i18n-001"></a>

## TC-I18N-001 — Dil değişse de para birimi TRY kalır

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 5.3, 6.2

**Ön koşullar:**

- TR/EN/DE biçimleyiciler ve ISO zaman damgası.

**Test verisi:**

- Aynı kuruş tutarı ve UTC tarih.

**Adımlar:**

1. Üç dilde fiyat ve tarihi biçimlendirin.
2. Para birimi ve tarih görünümünü karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Gösterim yerelleşir; tutar/para birimi değişmez. Dil ülke veya risk sinyali sayılmaz.

**Otomasyon:** `src/i18n/i18n.test.tsx` — `currency stays TRY and ISO dates follow the selected locale`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-i18n-002"></a>

## TC-I18N-002 — Üç dilde temel ekranların statik üretilmesi

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 6.2, 6.5

**Ön koşullar:**

- Kurgu katalog, sepet ve sipariş; React sunucu tarafı statik render.

**Test verisi:**

- tr, en, de.

**Adımlar:**

1. Mağaza, katalog, ürün, sepet, checkout, fiş ve diyalogları her dilde üretin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Beklenen yerelleştirilmiş metinler bulunur; render hata vermez.
- Bu tarayıcı etkileşimi veya uçtan uca satın alma testi değildir.

**Otomasyon:** `src/i18n/i18n.test.tsx` — `tr: store, catalog, product, cart, checkout, receipt and dialogs render`; `en: store, catalog, product, cart, checkout, receipt and dialogs render`; `de: store, catalog, product, cart, checkout, receipt and dialogs render`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ux-001"></a>

## TC-UX-001 — Fotoğrafı olmayan varyant başka renk görselini kullanmaz

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 5.2

**Ön koşullar:**

- Varyanta ait görsel yok; başka renk ve galeri görselleri mevcut.

**Test verisi:**

- Görseli eksik renk varyantı.

**Adımlar:**

1. Varyant görsel seçimini ve ürün detayı render'ını değerlendirin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Başka renk/ürün fotoğrafı ödünç alınmaz; uygun boş durum gösterilir.

**Otomasyon:** `src/utils/cart.test.ts` — `unphotographed colours never borrow another colour or gallery image`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-010"></a>

## TC-ORD-010 — Adet sınırları ve yanlış veri tipleri

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 1.6, 4.3

**Ön koşullar:**

- Aktif stoklu ürün; iş tablolarının başlangıç sayıları kaydedilmiş.

**Test verisi:**

- quantity: 0, -1, 1.5, 100, string 1 ve null.

**Adımlar:**

1. Her veri satırıyla ayrı sipariş isteği gönderin.
2. Yanıt kodunu ve ürün/sipariş/ödeme/stok hareketi değişmezlerini kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Her satır 400 VALIDATION_ERROR döner.
- Sipariş, kalem, sahiplik, ödeme, stok hareketi ve ürün sürümü/fiyatı/stoğu değişmez.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-ORD-010 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-011"></a>

## TC-ORD-011 — Başka ürüne ait varyant kimliği

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 1.6, 4.6

**Ön koşullar:**

- En az iki ürün ve farklı varyant kimlikleri.

**Test verisi:**

- A ürün kimliğiyle B varyant kimliği.

**Adımlar:**

1. Uyumsuz ürün/varyant çiftiyle sipariş verin.
2. İş tablolarının sayılarını karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- 409 PRODUCT_UNAVAILABLE döner; iş kaydı veya stok hareketi oluşmaz.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-ORD-011 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-012"></a>

## TC-ORD-012 — Stok yazımından sonra hata ve tam geri alma

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.5, 4.6, 9.2

**Ön koşullar:**

- Yalnızca fixture SQLite'ında ödeme INSERT'ini reddeden test tetikleyicisi.

**Test verisi:**

- Geçerli sipariş ve sabit işlem anahtarı.

**Adımlar:**

1. Siparişi gönderip ödeme yazımında hata oluşturun.
2. İş tablolarını, ürün sürümü/stoğunu ve transaction durumunu karşılaştırın.
3. Test tetikleyicisini kaldırıp aynı anahtarla tekrar gönderin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Genel 500 döner; iç hata ayrıntısı sızmaz; tüm iş yazımları geri alınır ve transaction kapanır.
- Tekrarda tam bir sipariş/ödeme oluşur ve stok yalnızca bir kez düşer. Misafir oturumu kurulması iş siparişi olarak sayılmaz.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-ORD-012 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-013"></a>

## TC-ORD-013 — Aynı anahtarla eşzamanlı tekrarlar

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.5, 4.6

**Ön koşullar:**

- İsteklerden önce kurulmuş tek misafir çerezi.

**Test verisi:**

- Aynı gövde ve anahtarla iki eşzamanlı POST; sonra farklı adet.

**Adımlar:**

1. İki isteği birlikte başlatın.
2. Sipariş kimlikleri, ödeme sayısı ve stoğu kontrol edin.
3. Anahtarı farklı gövdeyle tekrar kullanın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- İki yanıt aynı siparişe aittir; tek sipariş/ödeme/stok düşümü olur.
- Farklı gövde 409 IDEMPOTENCY_CONFLICT döner.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-ORD-013 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-014"></a>

## TC-ORD-014 — İptal edilen siparişi fiyat değişiminden sonra tekrar gönderme

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.5, 4.7, 5.5

**Ön koşullar:**

- Oluşturulup yetkili tarafından iptal edilmiş demo sipariş.

**Test verisi:**

- Sonradan artırılan katalog fiyatı; ilk isteğin gövdesi ve anahtarı.

**Adımlar:**

1. İptalden sonra ürünü yeniden fiyatlandırın.
2. İlk siparişi aynı anahtarla tekrar gönderin.
3. Fiş/ödeme durumu/sayısı ve stoğu karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- İptal durumu ve eski toplam/kalemler korunur; yeni satış oluşmaz.
- Tek ödeme cancelled_simulated durumundadır; stok başlangıç seviyesindedir.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-ORD-014 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ord-015"></a>

## TC-ORD-015 — Geçersiz sipariş durum geçişleri matrisi

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 4.7, 4.8

**Ön koşullar:**

- Her satırda hedef başlangıç durumuna getirilmiş ayrı sipariş.

**Test verisi:**

- preparing→delivered/unknown; shipped→preparing/cancelled; delivered→cancelled; cancelled→shipped.

**Adımlar:**

1. Her geçiş için öncesi fiş, ürün, ödeme ve audit sayısını kaydedin.
2. İzin verilmeyen durumu PATCH edin.
3. Kaydedilen değişmezleri karşılaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Her satır 400 döner; durum, stok, ödeme ve audit değişmez.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-ORD-015 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-010"></a>

## TC-SEC-010 — SQL benzeri girişle yetki veya fiş verisi alınamaz

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 1.5, 11.1

**Ön koşullar:**

- Gerçek olmayan yönetici ve ayrı misafir siparişi fixture'ı.

**Test verisi:**

- E-posta/URL kimliğinde tek tırnak ve OR 1=1 metni.

**Adımlar:**

1. Saldırgan e-posta ve yanlış parola ile giriş deneyin.
2. SQL benzeri sipariş kimliğiyle GET yapın.
3. Hesap sayısını ve yanıt içeriğini kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Giriş 401, fiş 404; müşteri bilgisi dönmez ve hesap sayısı değişmez.
- Bu belirli regresyon testi tam SQL injection veya sızma testi kapsamı değildir.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-SEC-010 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-sec-011"></a>

## TC-SEC-011 — Ek rol, kart ve prototype alanlarının ayıklanması

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 1.6, 3.1, 4.2

**Ön koşullar:**

- Yönetici hesabı bulunmayan geçici mağaza.

**Test verisi:**

- role/isAdmin, __proto__ ve gerçek kart olmayan synthetic-secret-marker alanları.

**Adımlar:**

1. Geçerli müşteri alanlarına ek ayrıcalık/kart alanları koyarak demo sipariş gönderin.
2. Saklanan müşteri JSON'unu, yanıtı ve Object.prototype'ı inceleyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Yalnızca izinli müşteri alanları saklanır; ek sır işaretleri yanıtta bulunmaz.
- Prototype veya yönetici hesapları değişmez. Gerçek kart numarası testte kullanılmaz.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-SEC-011 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-auth-010"></a>

## TC-AUTH-010 — İlk yönetici kurulumunda eşzamanlı yarış

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.6, 8.1

**Ön koşullar:**

- Henüz yönetici oluşturulmamış test sunucusu.

**Test verisi:**

- Aynı doğru kurulum anahtarı, iki farklı test e-postası.

**Adımlar:**

1. İki kurulum isteğini eşzamanlı gönderin.
2. Hesap, güvenlik kaydı ve kurulum audit sayısını kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Bir 201 ve bir 409 ALREADY_CONFIGURED; yalnızca bir hesap/rol/kurulum kaydı oluşur.
- Kazanan hesap MFA öncesinde yetkili değildir.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-AUTH-010 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-auth-011"></a>

## TC-AUTH-011 — Eski parola özetinin güvenli yükseltilmesi

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.1, 2.6

**Ön koşullar:**

- Test yöneticisinin parola özeti fixture'da eski scrypt biçiminde.

**Test verisi:**

- Yanlış parola; ardından doğru kurgu parola.

**Adımlar:**

1. Yanlış giriş deneyip özeti okuyun.
2. Doğru giriş yapıp özet türünü ve yönetim erişimini kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Yanlış giriş özeti değiştirmez.
- Doğru giriş Argon2id'ye yükseltir; MFA tamamlanmadan ürün API'si 403 döner.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-AUTH-011 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-auth-012"></a>

## TC-AUTH-012 — İki MFA ön oturumunda aynı kodla yarış

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.6, 11.4

**Ön koşullar:**

- TOTP kurulmuş hesap; parolayla açılmış iki farklı ön oturum.

**Test verisi:**

- Bir sonraki kabul edilen zaman adımının aynı kodu.

**Adımlar:**

1. İki doğrulama isteğini eşzamanlı gönderin.
2. Doğrulanmış oturum ve giriş audit sayısını okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Bir 200 ve bir 401; yalnızca bir doğrulanmış oturum ve bir giriş kaydı oluşur.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-AUTH-012 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-auth-013"></a>

## TC-AUTH-013 — Süresi dolmuş tam yönetici oturumu

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 2.2, 8.1

**Ön koşullar:**

- MFA doğrulanmış çerezin sunucu kaydı fixture'da süre dışına alınmış.

**Test verisi:**

- Eski yönetici çerezi.

**Adımlar:**

1. Ürün okuma/yazma ve audit yollarını çağırın.
2. Oturum endpoint'ini okuyun.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Yönetim işlemleri 401; oturum yanıtında admin null olur.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-AUTH-013 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-upl-010"></a>

## TC-UPL-010 — Geçersiz dosya yüklemeleri iz bırakmaz

**Öncelik:** P1 · **Yöntem:** Otomatik

**Gereksinimler:** 8.3

**Ön koşullar:**

- MFA doğrulanmış yönetici; başlangıç uploads dosya listesi/sayısı kaydedilmiş.

**Test verisi:**

- PNG-JPEG MIME uyuşmazlığı, bozuk imza, SVG, 5 MiB + 1 bayt ve anonim PNG.

**Adımlar:**

1. Her satırdaki dosyayı ham içerikle yükleyin.
2. HTTP durumunu, uploads tablosunu ve dosya listesini kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Sırasıyla 400/400/400/413/401; veritabanı kaydı ve yeni dosya oluşmaz.
- Tam görsel çözümleme veya kötü amaçlı dosya tarayıcısı bu testin kapsamı değildir.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-UPL-010 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-aud-010"></a>

## TC-AUD-010 — Audit yazımı başarısızsa ürün değişimi de geri alınır

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 8.2, 9.2

**Ön koşullar:**

- Yalnızca fixture'da product.update audit INSERT'ini reddeden tetikleyici.

**Test verisi:**

- Geçerli version ve artırılmış fiyatla PUT.

**Adımlar:**

1. Geçerli güncellemeyi gönderip audit hatası üretin.
2. Ürünü, stok hareketlerini ve audit sayısını karşılaştırın.
3. Tetikleyiciyi kaldırıp aynı geçerli güncellemeyi tekrarlayın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- İlk istek genel 500 döner; fiyat/version/stok/audit değişmez.
- Tekrar 200 döner; fiyat değişir ve tek audit kaydı eklenir.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-AUD-010 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-ops-010"></a>

## TC-OPS-010 — Eksik veya bozuk yedeğin geri dönüşü reddedilir

**Öncelik:** P0 · **Yöntem:** Otomatik

**Gereksinimler:** 9.5

**Ön koşullar:**

- Aktif fixture'dan ayrı test yedeği; hedef dizin yok.

**Test verisi:**

- completed=false, yanlış görsel sayısı ve bozuk SQLite dosyası.

**Adımlar:**

1. Her bozuk yedek türüyle restore deneyin.
2. Hedefin oluşmadığını ve asıl fixture'ın okunabildiğini kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Her giriş reddedilir; hedef oluşturulmaz ve kaynak mağaza verisi etkilenmez.

**Otomasyon:** `server/acceptance.test.mjs` — `TC-OPS-010 …`.

**Kanıt:** bu koşumun `case-results.json`, `events.jsonl` ve `junit.xml` dosyaları. Ortak bir otomatik teste eşlenen case'ler bağımsız test sayısı olarak toplanmaz.

<a id="tc-man-001"></a>

## TC-MAN-001 — Mobil demo satın alma, yenileme ve çıkış

**Öncelik:** P1 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 6.1, 11.6

**Ön koşullar:**

- Ayrı test DATA_DIRECTORY; 390×844 görünüm; kurgu müşteri; mevcut mağaza verisine test yazılmaz.

**Test verisi:**

- Stoklu ürün, bir adet, demo@example.test ve kurgu adres.

**Adımlar:**

1. Ürünü sepete ekleyip toplamı inceleyin.
2. Boş form gönderin; ilk hata odağını doğrulayıp kurgu bilgilerle tamamlayın.
3. Sayfayı yenileyin; fişi geçmişten açın.
4. Misafir çıkışı yapıp geçmişe tekrar bakın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Yatay taşma ve kapalı CTA yok; hata düzeltilebilir; toplam sunucu fişiyle aynı.
- Yenilemede sipariş görünür; çıkıştan sonra görünmez. Gerçek tahsilat/teslimat olmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-man-002"></a>

## TC-MAN-002 — Modal klavye odağı ve Escape

**Öncelik:** P1 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 6.4

**Ön koşullar:**

- Test tarayıcısı; yalnızca klavye ile kullanım.

**Test verisi:**

- Arama, sepet ve misafir hesabı diyalogları.

**Adımlar:**

1. Her diyaloğu klavyeyle açın.
2. İlk öğede Shift+Tab ve son öğede Tab kullanın.
3. Escape ile kapatın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Odak diyalogda kalır; arka içerik odaklanmaz; Escape kapatır ve odak açan düğmeye döner.
- Odak göstergesi görünür; ekran okuyucu diyaloğun adını duyurur.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-man-003"></a>

## TC-MAN-003 — Dil değişiminde sepet ve tutar korunması

**Öncelik:** P1 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 5.3, 6.2

**Ön koşullar:**

- Tarayıcıda iki kalemli test sepeti.

**Test verisi:**

- TR→EN→DE→TR sırası.

**Adımlar:**

1. Her dilde ürün/varyant, miktar ve toplamları kaydedin.
2. Dil değiştirip sepeti yeniden açın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Kimlikler/adetler ve kuruş toplamları aynı; metinler yerelleşir; TRY EUR/USD'ye dönüşmez.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-man-004"></a>

## TC-MAN-004 — Yönetici MFA kurulum ve yeniden giriş kullanıcı akışı

**Öncelik:** P0 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 2.6, 6.3

**Ön koşullar:**

- Yeni geçici test veritabanı ve test edenin kurgu hesabı; gerçek hesap kullanılmaz.

**Test verisi:**

- Tek kullanımlık test kurulum anahtarı ve test TOTP uygulaması; sırlar kanıta yazılmaz.

**Adımlar:**

1. Kurulumdan sonra MFA ekranına gelin; panel verisinin açılmadığını doğrulayın.
2. Test uygulamasını bağlayıp yanlış, doğru ve daha önce kullanılmış kodları deneyin.
3. Çıkış/giriş yapıp MFA'yı tekrarlayın; klavyeyle tüm alanları kullanın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Parola tek başına panel açmaz; kurulum/doğrulama hataları anlaşılırdır.
- Sırlar tarayıcı depolarında/loglarda bulunmaz; doğrulama sonrası yetkili panel açılır.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-man-005"></a>

## TC-MAN-005 — Sipariş yanıtı kaybolduğunda güvenli tekrar

**Öncelik:** P0 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 4.5, 6.5

**Ön koşullar:**

- Ayrı test ortamı; yanıt kaybı kontrollü proxy/test aracıyla yalnızca bu testte oluşturulabilir.

**Test verisi:**

- Sunucuda işlenen, istemciye yanıtı ulaşmayan demo sipariş.

**Adımlar:**

1. POST sunucuda commit olduktan sonra yanıtı düşürün.
2. Belirsiz sonucu görün; formu değiştirip yeni sipariş başlatılamadığını doğrulayın.
3. Sipariş Sonucunu Kontrol Et ile aynı denemeyi tekrar gönderin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- İlk anahtar/gövde korunur; tek sipariş ve stok düşümü vardır.
- Yalnızca tarayıcıyı çevrim dışı yapmak yanıtın commit sonrası kaybolduğunu kanıtlamaz; bu ayrımı raporlayın.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-man-006"></a>

## TC-MAN-006 — Erişilebilirlik kabul matrisi

**Öncelik:** P1 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 6.4, 11.8

**Ön koşullar:**

- Temel ekranlar ve hata/boş/yükleniyor durumları; test aracı ve ekran okuyucu sürümleri kaydedilmiş.

**Test verisi:**

- 390, 768 ve 1440 px; %200 yakınlaştırma; klavye ve ekran okuyucu.

**Adımlar:**

1. Etiket, ad/rol/değer, başlık sırası, kontrast, odak, hedef boyutu ve taşmayı kontrol edin.
2. Uygun otomatik taramayı çalıştırın; bulguları manuel doğrulayın.
3. Bulguları WCAG ölçütü, ekran ve düzeltme adımıyla kaydedin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Kritik kullanım engeli ve açıklanmamış ihlal kalmaz; sonuç kapsamıyla raporlanır.
- Otomatik taramanın geçmesi tek başına WCAG 2.2 AA uygunluğu sayılmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-man-007"></a>

## TC-MAN-007 — Güvenilmeyen ürün metninin tarayıcıda düz metin gösterimi

**Öncelik:** P0 · **Yöntem:** Manuel — yürütme kanıtı bekliyor

**Gereksinimler:** 1.5, 1.6

**Ön koşullar:**

- Ayrı test kataloğu ve test yetkili hesabı; veri gerçek mağazaya yazılmaz.

**Test verisi:**

- Ürün adı/açıklamasında zararsız script/img-onerror test işaretleri; harici veri gönderimi içermeyen payload.

**Adımlar:**

1. Test metnini kaydedin; katalog, detay, sepet ve fişi açın.
2. DOM'da etkin script/event handler oluşmadığını kontrol edin.
3. CSP ihlallerini ve konsolu inceleyin; test verisini fixture ile temizleyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Metin çalıştırılmaz; HTML olarak yorumlanmaz. CSP tek savunma olarak kullanılmaz.
- Kanıtta parola, çerez, MFA sırrı veya gerçek müşteri verisi bulunmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

<a id="tc-pay-001"></a>

## TC-PAY-001 — Sahte, tekrarlanan ve sırası bozuk ödeme bildirimleri

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** 4.4, 4.5, 11.3

**Ön koşullar:**

- Gerçek sağlayıcının sandbox entegrasyonu ve imzalı bildirim sözleşmesi.

**Test verisi:**

- Geçersiz imza, eski zaman damgası, aynı event ID ve out-of-order bildirimler.

**Adımlar:**

1. Geçersiz imzalı/eski bildirimi gönderin.
2. Geçerli bildirimi iki kez ve farklı sırada gönderin.
3. Sağlayıcı işlem kimliğiyle sipariş/tahsilatı uzlaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Geçersiz bildirim durum değiştirmez; aynı olay tek kez işlenir.
- Tek tahsilat ve izinli durum geçişleri; tarayıcı dönüş URL'si ödeme başarısı sayılmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Ödeme sağlayıcısı ve webhook henüz yok. Demo sipariş testi bu case yerine geçmez.

<a id="tc-pay-002"></a>

## TC-PAY-002 — Başarısız, bekleyen, iptal ve iade yaşam döngüsü

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** 4.7, 4.8, 11.6

**Ön koşullar:**

- Ödeme durum makinesi, stok rezervasyon ve iade sözleşmesi onaylanmış.

**Test verisi:**

- Sandbox decline/pending/cancel/refund ve yinelenen iade isteği.

**Adımlar:**

1. Her ödeme sonucunu üretin; aynı siparişin denemelerini inceleyin.
2. Yetkili/yetkisiz iade ve tekrarı deneyin.
3. Stok ve sağlayıcı mali kayıtlarını uzlaştırın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Sipariş ile ödeme denemesi ayrı kalır; stok politika gereği tek kez ayrılır/serbest bırakılır.
- Yetkisiz ve çift iade olmaz; finansal değişim denetlenir.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Gerçek ödeme/iade ve başarısız demo ödeme durumları uygulanmadı.

<a id="tc-pay-003"></a>

## TC-PAY-003 — Mobil sağlayıcı ödeme ve 3DS dönüşü

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** 4.1, 4.2, 4.9, 11.6

**Ön koşullar:**

- Sağlayıcının barındırdığı sandbox ödeme alanı ve desteklenen mobil tarayıcılar.

**Test verisi:**

- Yalnızca sağlayıcının resmî sandbox test araçları.

**Adımlar:**

1. Mobilde ödeme/3DS başarılı, iptal ve başarısız dönüşlerini deneyin.
2. Webhook sonucuyla son ekranı uzlaştırın.
3. Uygulama log/veritabanı/tarayıcı depolarını kart verisi açısından inceleyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Kart/CVV uygulamada saklanmaz; dönüş sayfasıyla sahte başarı üretilemez.
- Her sonuç anlaşılır; toplam sunucu ve sağlayıcı tutarıyla aynıdır.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Sağlayıcı ve 3DS entegrasyonu bulunmuyor.

<a id="tc-ops-020"></a>

## TC-OPS-020 — Şifreli dış yedek, alarm ve kurtarma provası

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** 7.5, 9.5

**Ön koşullar:**

- Ayrı test dağıtımı; şifreli dış yedek ve ayrı MFA anahtarı; onaylı RPO/RTO.

**Test verisi:**

- Kontrollü servis kaybı, eksik yedek ve bağımsız alarm hedefi.

**Adımlar:**

1. Yedek/izleme zamanlamasını çalıştırıp kontrollü arıza üretin.
2. Yeni test makinesine veritabanı, görsel ve ayrı anahtarı geri getirin.
3. Kurtarma süresi ve son kaydın zamanını ölçün.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Alarm alınır; veriler ve MFA onaylı sınırlar içinde geri gelir.
- Yerel fixture restore sonucu gerçek dağıtım RPO/RTO kanıtı sayılmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Dağıtım, dış yedek, alarm ve kurtarma hedefleri henüz belirlenmedi.

<a id="tc-legal-001"></a>

## TC-LEGAL-001 — İşletme, sözleşme, çerez ve veri sahibi süreçleri

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** 3.2, 3.6, 5.1, 5.4, 10.1, 10.3, 10.4

**Ön koşullar:**

- İşletme kimliği, uygulanabilir onaylı hukuki metinler ve veri saklama süreçleri.

**Test verisi:**

- Kurgu veri sahibi talebi, çerez tercihleri ve örnek sipariş sözleşmesi sürümü.

**Adımlar:**

1. İşletme/destek/sözleşme/fiyat bilgilerini ödeme öncesinde inceleyin.
2. Varsa zorunlu olmayan çerezleri reddedin; yüklenmediklerini doğrulayın.
3. Düzeltme/silme talebini süre ve yedek politikasıyla test edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Onaylar karıştırılmaz; uygun metin sürümü izlenir; talepler uygulanabilir politikaya göre sonuçlanır.
- Prototip açıklama sayfası hukuki uygunluk veya satış sözleşmesi yerine geçmez.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** İşletme bilgileri, güncel hukuki inceleme ve veri sahibi/saklama süreçleri eksik.

<a id="tc-frd-001"></a>

## TC-FRD-001 — Ödeme olayının eksiksiz ve tekil dışa aktarımı

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD, 4.5

**Ön koşullar:**

- Olay şeması ve batch export uygulanmış; ödeme denemesi/sipariş ayrımı kesinleşmiş.

**Test verisi:**

- Aynı müşterinin başarılı, başarısız ve bekleyen denemeleri; tekrar gönderilen event ID.

**Adımlar:**

1. Kontrollü denemeleri üretip batch export alın.
2. Event/deneme/sipariş kimliklerini ve zaman/tutar/para birimini karşılaştırın.
3. Aynı olayı tekrar aktarın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Her deneme kaybolmadan ve çoğalmadan aktarılır; is_simulated ve schema_version bulunur.
- Gerçek kart/veri eklenmez; başarısız denemeler yalnızca sipariş tamamlanmadı diye kaybolmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** İşlem olayları ve export henüz uygulanmadı; bu gelecek kabul sözleşmesi taslağıdır.

<a id="tc-frd-002"></a>

## TC-FRD-002 — İşlem zamanı özelliklerinde geleceğe bakma engeli

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD

**Ön koşullar:**

- Mağaza olaylarına uyarlanmış özellik sözleşmesi.

**Test verisi:**

- Bilinen zaman sıralı müşteri geçmişi, aynı zaman damgalı ve gelecekteki olaylar.

**Adımlar:**

1. Bir hedef işlemin özelliklerini hesaplayın.
2. Gelecek olay ekleyip geçmiş hedefin özelliklerini yeniden hesaplayın.
3. Aynı zaman damgasındaki olayların politika davranışını kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Gelecek olay hedefin geçmiş özelliklerini değiştirmez; hedef/etiket özelliklere sızmaz.
- Aynı zaman damgası davranışı mevcut Spark protokolüyle açıkça uzlaştırılır.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Canlı/mağaza özellik adaptörü henüz yok; Spark deneyi bu entegrasyonun doğrulaması değildir.

<a id="tc-frd-003"></a>

## TC-FRD-003 — TRY tutarı ile EUR maliyet varsayımını karıştırmama

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD, 4.3

**Ön koşullar:**

- Kuruş/tutar/para birimi ve varsa kur dönüşüm politikası belirlenmiş.

**Test verisi:**

- Aynı sayısal tutarla TRY/EUR; eksik/uyumsuz para birimi.

**Adımlar:**

1. Export, özellik ve maliyet hesabından kontrollü işlemler geçirin.
2. Para birimi eksik/uyumsuz giriş gönderin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Birimler ve kur zamanı açık; sessiz TRY/EUR birleştirmesi yapılmaz.
- Desteklenmeyen para birimi açık hataya veya onaylı politikaya gider; yanlış finansal sonuç üretilmez.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Mağaza-model para birimi ve maliyet sözleşmesi henüz onaylanmadı.

<a id="tc-frd-004"></a>

## TC-FRD-004 — Model sürümü ve kararın tekrar üretilebilirliği

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD, 8.2

**Ön koşullar:**

- Sabit model artefact/hash, özellik sürümü ve eşik kayıt sözleşmesi.

**Test verisi:**

- Dondurulmuş örnek işlem ve geçmiş snapshot'ı.

**Adımlar:**

1. Aynı snapshot'ı aynı sürümle tekrar puanlayın.
2. Karar kaydındaki model/özellik/eşik sürümünü kontrol edin.
3. Eski kararı yeni model dağıtımından sonra eski sürümle yeniden üretin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Önceden tanımlanmış sayısal tolerans içinde skor ve aynı karar elde edilir.
- Karar kaynağı model/kural/mock olarak açık; artefact bulunmuyorsa tekrar üretildi denmez.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Model karar servisi, sürüm deposu ve tolerans henüz tanımlanmadı.

<a id="tc-frd-005"></a>

## TC-FRD-005 — Zaman aşımı ve karar servisi kesintisi

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD, 7.5

**Ön koşullar:**

- İşletmece onaylı zaman aşımı ve fail-open/fail-closed/manuel inceleme politikası.

**Test verisi:**

- Yavaş yanıt, erişilemez servis, bozuk yanıt ve tekrarlanan istek.

**Adımlar:**

1. Her servis hatasını izole test ortamında oluşturun.
2. Sipariş/ödeme akışı ve tekrar davranışını inceleyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Onaylı politika uygulanır; çift sipariş/tahsilat ve sonsuz bekleme olmaz.
- Servis hatası gerçek fraud etiketi veya modelin negatif kararı gibi kaydedilmez.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Karar servisi ve iş politikası henüz yok; karar varsayılmadı.

<a id="tc-frd-006"></a>

## TC-FRD-006 — Eğitim, kalibrasyon, eşik ve test ayrımı

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD

**Ön koşullar:**

- Mağaza verisine uygun değerlendirme protokolü; zaman ve müşteri/hesap tekrarı politikası kayıtlı.

**Test verisi:**

- Bilinen tarihli olaylar ve sonradan edinilen doğrulama etiketleri.

**Adımlar:**

1. Kronolojik bölmeleri ve özellik/ön işleme fit kaynaklarını denetleyin.
2. Kalibrasyon/eşik seçimini final testten ayırın.
3. Müşteri/hesap tekrarının kullanım senaryosuna uygunluğunu açıkça raporlayın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Gelecek ve final test verisi fit/eşik kararlarına girmez; etiket olgunlaşma zamanı korunur.
- Sentetik sonuç gerçek mağaza başarısı olarak sunulmaz; müşteri tekrarının izin gerekçesi veya ayrı tutulması açıkça belirtilir.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Mağaza veri seti/adaptasyonu ve bağımsız değerlendirme protokolü henüz yok.

<a id="tc-frd-007"></a>

## TC-FRD-007 — Risk kararı ile doğrulanmış fraud etiketini ayırma

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD

**Ön koşullar:**

- Skor/karar/ground truth alanları ve etiket kaynağı ayrı tasarlanmış.

**Test verisi:**

- Yüksek tutarlı normal işlem, model uyarısı ve sonradan doğrulanan fraud olayı.

**Adımlar:**

1. Her olayı karar ve etiket kayıtlarına geçirin.
2. Model uyarısının eğitim etiketi olup olmadığını inceleyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Model uyarısı, yüksek tutar veya ödeme reddi tek başına is_fraud=1 üretmez.
- Ground truth kaynağı/zamanı izlenir; karar sonradan etiket diye geri beslenmez.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Karar/etiket depoları ve etiketleme süreci henüz uygulanmadı.

<a id="tc-frd-008"></a>

## TC-FRD-008 — Metrikler ve finansal maliyet kabulü

**Öncelik:** P1 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD

**Ön koşullar:**

- Dondurulmuş bağımsız test, onaylı maliyetler/eşik ve önceden belirlenmiş kabul sınırları.

**Test verisi:**

- Dengesiz sınıf dağılımlı etiketli test kümesi ve para birimi sözleşmesi.

**Adımlar:**

1. PR-AUC, precision, recall, karışıklık matrisi ve maliyeti hesaplayın.
2. Temel yöntemle aynı testte karşılaştırın; örnek sayısı ve belirsizliği raporlayın.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Sonuçlar önceden onaylı sınırlarla değerlendirilir; burada sayısal başarı eşiği uydurulmaz.
- Accuracy tek başına kabul sayılmaz; yerel/sentetik ile bağımsız gerçek test ayrılır.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Mağaza test verisi, maliyetler ve sayısal kabul sınırları henüz belirlenmedi.

<a id="tc-frd-009"></a>

## TC-FRD-009 — Yeni müşteri ve eksik özellik davranışı

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD

**Ön koşullar:**

- Yeni müşteri/eksik geçmiş/uyumsuz şema politikası açıkça belirlenmiş.

**Test verisi:**

- İlk işlem, eksik geçmiş, bilinmeyen özellik sürümü ve eksik zorunlu alan.

**Adımlar:**

1. Her veri türünü skorlamaya gönderin.
2. Varsayılanların eğitim sözleşmesiyle uyumunu ve karar kaydını kontrol edin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Sessiz yanlış sıfır veya yanlış güvenli karar oluşmaz; sözleşmeye göre hata/fallback üretilir.
- Yeni müşteri sırf geçmişi yok diye doğrulanmış fraud sayılmaz.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Özellik sözleşmesi ve karar fallback politikası henüz yok.

<a id="tc-frd-010"></a>

## TC-FRD-010 — Dil veya teslimat adresinden geçersiz risk türetmeme

**Öncelik:** P0 · **Yöntem:** Blokeli — ön koşul eksik

**Gereksinimler:** PLAN-FRAUD

**Ön koşullar:**

- Sunum alanları ve işlem konumu için doğrulanmış özellik sözleşmesi.

**Test verisi:**

- Aynı olayın TR/EN/DE sunum tercihi; aynı işlem için farklı teslimat adresi.

**Adımlar:**

1. Yalnızca sunum dilini değiştirip özellik/karar girdisini karşılaştırın.
2. Teslimat koordinatının işlem konumu veya seyahat hızı diye kullanılmadığını inceleyin.

**Beklenen sonuç ve değişmemesi gerekenler:**

- Dil ülke/konum kanıtı sayılmaz; model girdisi olmayan sunum alanı skoru değiştirmez.
- Teslimat adresinden impossible-travel üretilmez; gerçek konum kanıtı yoksa eksiklik açıkça ele alınır.

**Kanıt kaydı:** koşum ID'si, kaynak sürümü/hash, cihaz/tarayıcı, adım bazlı gerçek sonuç, hassas verisiz ekran görüntüsü/istek kimliği, test eden ve hata kaydı. Kanıt olmadan NOT_RUN kalır.

**Blokaj:** Mağaza-model özellik adaptörü henüz yok; bu gelecek aşamanın test tasarımıdır.
