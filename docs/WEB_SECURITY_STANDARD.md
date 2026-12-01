# CODEX — GÜVENLİ WEB SİTESİ VE E-TİCARET GELİŞTİRME TEMEL İLKELERİ

## AMAÇ VE GENEL KURALLAR

Geliştirilecek tüm web siteleri ve e-ticaret projeleri güvenli, hızlı, erişilebilir, mobil uyumlu, kullanıcı dostu, ölçeklenebilir, bakımı kolay ve ilgili mevzuata uygun olmalıdır.

Güvenlik sonradan eklenen bir özellik değildir. Yazılım mimarisinden veritabanına, kullanıcı arayüzünden ödeme sistemine kadar her aşamada temel gereksinimdir.

Aşağıdaki kurallar geliştirme sürecinin tamamında uygulanmalıdır. Uygulanamayan kuralların nedeni, oluşturduğu risk ve önerilen güvenli alternatif belirtilmelidir.

## 1. TEMEL MİMARİ VE SİBER GÜVENLİK

- [ZORUNLU] Tüm web sayfaları, API'ler ve yönetim paneli HTTPS/TLS üzerinden çalışmalıdır. HTTP bağlantıları HTTPS'ye yönlendirilmelidir.
- [ZORUNLU] HSTS, Content-Security-Policy (CSP), X-Content-Type-Options, Referrer-Policy ve uygun güvenlik başlıkları kullanılmalıdır.
- [ZORUNLU] Güvenlik yalnızca ön yüzdeki kontrollere dayanmamalıdır. Kritik doğrulamalar sunucu tarafında yapılmalıdır.
- [ZORUNLU] OWASP Top 10, OWASP API Security Top 10 ve OWASP ASVS güvenlik standartları geliştirme ve test süreçlerinde esas alınmalıdır.
- [ZORUNLU] SQL/NoSQL Injection, XSS, CSRF, SSRF, IDOR/BOLA ve yetki atlama gibi saldırılara karşı önlemler alınmalıdır.
- [ZORUNLU] Veritabanı sorgularında parametreli sorgular, API girişlerinde şema doğrulaması ve kullanıcı verilerinin gösteriminde güvenli çıktı işleme uygulanmalıdır.
- [ZORUNLU] API anahtarları, gizli token'lar, şifreler ve diğer kritik bilgiler kaynak kodda veya ön yüz paketlerinde saklanmamalıdır.
- [ZORUNLU] Geliştirme, test ve üretim ortamları birbirinden ayrılmalıdır.

## 2. ÜYELİK, OTURUM VE YETKİLENDİRME

- [ZORUNLU] Kullanıcı şifreleri düz metin saklanmamalıdır. Argon2id gibi güçlü parola özetleme yöntemleri kullanılmalıdır.
- [ZORUNLU] Oturum çerezleri Secure, HttpOnly ve uygun SameSite ayarlarıyla korunmalıdır.
- [ZORUNLU] Giriş, şifre sıfırlama ve kritik API işlemlerinde hız sınırlandırması ve kötüye kullanım koruması uygulanmalıdır.
- [ZORUNLU] Şifre sıfırlama bağlantıları tek kullanımlık, kısa ömürlü ve tahmin edilemez olmalıdır.
- [ZORUNLU] Her müşteri yalnızca kendisine ait sipariş, adres, profil ve belgelere erişebilmelidir. Her istekte sunucu tarafında yetki kontrolü yapılmalıdır.
- [ZORUNLU] Yönetici ve personel hesaplarında çok faktörlü kimlik doğrulama (MFA) ve rol tabanlı yetkilendirme bulunmalıdır.
- [ÖNERİLEN] Müşterilere güvenli oturum sonlandırma, güçlü parola ve uygun olduğunda passkey/MFA seçenekleri sunulmalıdır.

## 3. KİŞİSEL VERİLER VE GİZLİLİK

- [ZORUNLU] Yalnızca gerçekten ihtiyaç duyulan kişisel veriler toplanmalıdır.
- [ZORUNLU] KVKK kapsamında aydınlatma, gerektiğinde açık rıza ve veri sahibi başvuru süreçleri tasarlanmalıdır. Açık rıza ile sözleşme onayı karıştırılmamalıdır.
- [ZORUNLU] Zorunlu olmayan analitik ve reklam çerezleri için mevzuata uygun çerez tercih sistemi oluşturulmalıdır. Reddetme seçeneği de kolay erişilebilir olmalıdır.
- [ZORUNLU] Hassas veriler aktarım sırasında ve gerektiğinde depolama sırasında şifrelenmelidir. Şifreler geri çözülebilir şekilde saklanmamalıdır.
- [ZORUNLU] Parolalar, ödeme bilgileri, gizli anahtarlar ve hassas kişisel veriler hata kayıtlarına veya uygulama günlüklerine yazılmamalıdır.
- [ZORUNLU] Kişisel verilerin düzeltilmesi, silinmesi, saklama süreleri sonunda imhası ve ilgili hakların kullanılması için süreçler oluşturulmalıdır.
- [ZORUNLU] Üçüncü taraflarla veri paylaşımı ve yurt dışına veri aktarımı ayrıca değerlendirilmelidir.

## 4. ÖDEME, SEPET VE SİPARİŞ GÜVENLİĞİ

- [ZORUNLU] Ödemelerde güvenilir, ilgili PCI DSS yükümlülüklerini karşılayan bir ödeme sağlayıcısı kullanılmalıdır. Mümkünse sağlayıcının barındırdığı ödeme sayfası veya güvenli ödeme alanları tercih edilmelidir.
- [ZORUNLU] Kart numarası, CVV/CVC ve hassas kart doğrulama verileri uygulamanın kendi sunucusunda, veritabanında veya loglarında saklanmamalıdır.
- [ZORUNLU] Ürün fiyatı, indirim, vergi, kargo ve toplam sipariş tutarı sunucu tarafından hesaplanmalıdır. Tarayıcıdan gelen fiyat bilgilerine güvenilmemelidir.
- [ZORUNLU] Ödemenin başarılı olduğu yalnızca müşterinin yönlendirildiği sayfaya göre belirlenmemelidir. Güvenli sunucu doğrulaması ve imzalı ödeme bildirimleri kullanılmalıdır.
- [ZORUNLU] Ödeme bildirimlerinde imza doğrulama, tekrar oynatma koruması ve idempotent işlem mantığı kullanılmalıdır. Çift sipariş ve çift tahsilat engellenmelidir.
- [ZORUNLU] Stok, kupon ve kampanya kontrolleri eşzamanlı işlemlerde tutarlı çalışmalıdır.
- [ZORUNLU] Başarılı, başarısız, bekleyen, iptal edilmiş ve iade edilmiş sipariş durumları doğru yönetilmelidir.
- [ZORUNLU] İptal, iade ve finansal değişiklikler yalnızca yetkili kişiler tarafından gerçekleştirilebilmeli ve denetlenebilir biçimde kaydedilmelidir.
- [ÖNERİLEN] Uygun ödeme senaryolarında 3D Secure/SCA ve dolandırıcılık önleme kontrolleri değerlendirilmelidir.

## 5. MÜŞTERİ GÜVENİ VE E-TİCARET ŞEFFAFLIĞI

- [ZORUNLU] İşletme unvanı, iletişim bilgileri, müşteri destek kanalları ve gerekli yasal bilgiler kolay bulunabilir olmalıdır.
- [ZORUNLU] Ürünlerde anlaşılır açıklamalar, gerçek görseller, teknik özellikler, varyantlar ve doğru stok bilgisi bulunmalıdır.
- [ZORUNLU] Vergi, kargo ve ek ücretler dahil toplam sipariş maliyeti ödeme öncesinde açıkça gösterilmelidir. Gizli ücret eklenmemelidir.
- [ZORUNLU] Ön bilgilendirme, mesafeli satış sözleşmesi, teslimat, iptal, iade ve cayma hakkı koşulları açık ve erişilebilir olmalıdır. Geçerli istisnalar doğru anlatılmalıdır.
- [ZORUNLU] Ödeme öncesi sipariş özeti sunulmalı; siparişten sonra sipariş numarası ve teyit bilgileri verilmelidir.
- [ZORUNLU] Müşteri sipariş takibi, destek, şikâyet ve iade süreçlerine kolayca ulaşabilmelidir.
- [ZORUNLU] Sahte indirimler, yanıltıcı stok uyarıları, gizlenmiş ücretler, zorla üyelik veya aldatıcı arayüzler kullanılmamalıdır.
- [ÖNERİLEN] Üyeliksiz alışveriş, kolay adres düzenleme ve anlaşılır ödeme hatası mesajları sunulmalıdır.

## 6. ARAYÜZ, MOBİL UYUMLULUK VE ERİŞİLEBİLİRLİK

- [ZORUNLU] Site telefon, tablet ve masaüstünde sorunsuz çalışmalıdır. Mobil öncelikli tasarım uygulanmalıdır.
- [ZORUNLU] Menü, arama, ürün filtreleme, kategori yapısı ve sepet kullanıcı tarafından kolay anlaşılmalıdır.
- [ZORUNLU] Form alanlarında anlaşılır etiketler, doğrulama mesajları ve hatayı düzeltme yolları olmalıdır. Hata durumunda girilen bilgiler gereksiz yere silinmemelidir.
- [ZORUNLU] WCAG 2.2 AA erişilebilirlik seviyesi hedeflenmelidir. Klavye ile kullanım, odak göstergeleri, uygun kontrast, ekran okuyucu etiketleri ve alternatif metinler sağlanmalıdır.
- [ZORUNLU] Yükleniyor, hata, boş sonuç, başarılı işlem ve başarısız ödeme durumları açıkça gösterilmelidir.
- [ÖNERİLEN] Optimize edilmiş ürün görselleri, net satın alma butonları ve dikkat dağıtmayan bir tasarım tercih edilmelidir.

## 7. PERFORMANS, SEO VE SİSTEM GÜVENİLİRLİĞİ

- [ZORUNLU] Görseller optimize edilmeli, gereksiz JavaScript azaltılmalı ve uygun önbellek/CDN kullanımı sağlanmalıdır.
- [HEDEF] Gerçek kullanıcı ölçümlerinin 75. yüzdelik değerinde Core Web Vitals hedefleri: LCP en fazla 2,5 saniye; INP en fazla 200 milisaniye; CLS en fazla 0,1.
- [ZORUNLU] SEO için anlamlı URL, sayfa başlığı, meta açıklaması, canonical etiketi, sitemap, robots kuralları ve uygun ürün yapılandırılmış verileri kullanılmalıdır.
- [ZORUNLU] 404 ve 500 gibi hata durumlarında anlaşılır ve güvenli sayfalar oluşturulmalı; sistemin iç teknik ayrıntıları kullanıcıya gösterilmemelidir.
- [ZORUNLU] Yedekleme, geri yükleme, çalışma süresi izleme, hata bildirimi ve güvenlik olayı müdahale planları oluşturulmalıdır.

## 8. YÖNETİM PANELİ VE OPERASYON

- [ZORUNLU] Yönetim paneli müşteri yetkilerinden ayrılmalı; ürün, fiyat, kampanya, sipariş, iade ve kullanıcı yönetimi işlemleri rol bazında sınırlandırılmalıdır.
- [ZORUNLU] Kritik yönetim işlemleri için kimin, ne zaman, neyi değiştirdiğini gösteren güvenli denetim kayıtları tutulmalıdır.
- [ZORUNLU] Ürün ve sipariş girişleri doğrulanmalı; dosya yüklemelerinde dosya türü, boyutu ve saklama güvenliği kontrol edilmelidir.
- [ÖNERİLEN] Şüpheli girişler, anormal ödeme denemeleri ve sipariş/stok tutarsızlıkları için uyarılar oluşturulmalıdır.

## 9. GELİŞTİRME, TEST VE YAYIN STANDARTLARI

- [ZORUNLU] Aktif olarak bakımı yapılan yazılım bileşenleri kullanılmalı; paketler düzenli taranmalı ve güvenlik güncellemeleri uygulanmalıdır.
- [ZORUNLU] Birim, entegrasyon, uçtan uca, yetki kontrolü ve ödeme testleri yazılmalıdır. Başarısız ve saldırgan işlem senaryoları da test edilmelidir.
- [ZORUNLU] CI/CD sürecinde bağımlılık taraması, gizli anahtar taraması, kod güvenlik analizi ve kontrollü dağıtım uygulanmalıdır.
- [ZORUNLU] Üretimde test kartları, sahte ödeme ayarları, hata ayıklama modu, varsayılan şifreler ve örnek müşteri verileri bırakılmamalıdır.
- [ZORUNLU] Veritabanı yedekleri düzenli alınmalı; geri yüklemenin gerçekten çalıştığı test edilmelidir.
- [ZORUNLU] Yayından önce güvenlik incelemesi ve uygun kapsamda sızma testi yapılmalıdır. Kritik veya yüksek riskli açıklar giderilmeden yayın yapılmamalıdır.
- [ZORUNLU] Yeni özellik ve güncellemeler sonrasında güvenlik, performans ve erişilebilirlik testleri tekrarlanmalıdır.

## 10. TÜRKİYE'DEKİ YASAL YÜKÜMLÜLÜKLER

- [ZORUNLU] 6698 sayılı KVKK, 6563 sayılı Elektronik Ticaretin Düzenlenmesi Hakkında Kanun, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve ilgili düzenlemeler açısından yükümlülükler kontrol edilmelidir.
- [ZORUNLU] Mesafeli satış, ön bilgilendirme ve cayma hakkı süreçleri iş modeline göre değerlendirilerek uygun hukuki incelemeden geçirilmelidir.
- [ZORUNLU] ETBİS kayıt/bildirim ve ticari elektronik ileti için İYS/onay gerekliliklerinin işletmeye uygulanıp uygulanmadığı kontrol edilmelidir.
- [ZORUNLU] Fatura, e-belge, vergi, muhasebe ve saklama gereksinimleri işletmenin durumuna uygun tasarlanmalıdır.
- [ZORUNLU] Gizlilik politikası ve diğer hukuki metinler rastgele şablonlarla oluşturulup doğrulanmadan mevzuata uygun olarak sunulmamalıdır.

## 11. ZORUNLU KABUL TESTLERİ

Aşağıdaki kontroller başarılı olmadan projeye tamamlandı onayı verilmemelidir:

- Başka bir müşterinin sipariş veya adres bilgilerine API/URL kimliği değiştirilerek erişilememelidir.
- Tarayıcı üzerinden fiyat, indirim veya vergi değiştirildiğinde yanlış tutarda ödeme alınamamalıdır.
- Aynı ödeme bildirimi tekrar gönderildiğinde ikinci sipariş veya ikinci tahsilat oluşmamalıdır.
- Yönetici hesabı MFA korumasını aşamamalı; personel kendisine verilmeyen yetkileri kullanamamalıdır.
- Gizli anahtarlar, kart verileri ve hassas bilgiler kod, log veya güvensiz tarayıcı depolarında bulunmamalıdır.
- Mobil satın alma, başarısız ödeme, iade talebi ve sipariş takibi baştan sona test edilmelidir.
- Çerez tercihleri, kişisel veri bilgilendirmeleri, sözleşmeler ve fiyat/teslimat bilgileri doğru çalışmalıdır.
- Güvenlik taraması, yedekten geri dönüş, erişilebilirlik ve performans testlerinin sonuçları raporlanmalıdır.

## 12. CODEX'E UYGULAMA TALİMATI

Bu ilkeleri tüm projelerde geliştirme standardı olarak kullan.

1. Projeye başlamadan önce sistem mimarisini ve tehdit modelini oluştur.
2. Güvenlik, veri koruma ve işlevsel gereksinimleri ilk aşamada belirle.
3. İşleri kritik, yüksek ve normal öncelik seviyelerine ayır.
4. Her gereksinimin hangi kod, bileşen veya altyapı katmanında karşılandığını belirt.
5. Her güvenlik önleminin nasıl test edildiğini göster.
6. Tamamlanan, eksik ve uygulanamaz maddeleri ayrı raporla.
7. Doğrulanmamış hiçbir özelliği tamamlanmış veya güvenli olarak gösterme.
8. İlgili e-ticaret özelliği olmayan genel web sitelerinde ödeme ve sipariş kurallarını uygulanamaz olarak işaretle.
9. Güvenlik açıklarını veya kritik işlev hatalarını yalnızca görsel düzenlemelerle gizleme.
10. Siteyi yalnızca çalışıyor olması nedeniyle tamamlanmış kabul etme; güvenlik, test, erişilebilirlik, performans ve işlevsel kabul kriterlerini de karşıla.

**TEMEL PRENSİP:** Önce güvenli ve doğru çalışan altyapı; ardından kullanıcı deneyimi, performans ve görsel tasarım. Güvenlik ile kullanılabilirlik birlikte ele alınmalıdır.

**REFERANS STANDARTLAR:** OWASP Top 10, OWASP API Security Top 10, OWASP ASVS, OWASP Cheat Sheet Series, NIST SP 800-63, PCI DSS 4.x, WCAG 2.2 ve Türkiye'deki ilgili KVKK/e-ticaret/tüketici mevzuatı.