# Mimari ve tehdit modeli

Tarih: 1 Kasım 2026. Kapsam: yerel Cozi Home prototipi. Bu belge üretim onayı değildir.

## Veri akışı ve güven sınırları

Tarayıcı → aynı origin Express API → SQLite / yükleme dizini. React/Vite geliştirme sunucusu yalnızca yerelde kullanılır. Üretimde HTTPS sonlandıran ters vekil → yalnızca güvenilen vekilden bağlantı kabul eden Node süreci gerekir. Tarayıcıdan gelen kimlik, fiyat, miktar, rol, durum ve dosya içeriği güvenilmezdir.

Varlıklar: yönetici oturumları, MFA sırları, ürün/stok kayıtları, müşteri iletişim/adres bilgileri, siparişler, yedekler ve denetim kayıtları. Ödeme sağlayıcısı ve fraud servisi mevcut değildir. Kart verisi toplanmaz. Demo ödeme, gerçek tahsilat kanıtı değildir.

## Öncelikler ve kontrol sahipleri

| Öncelik | Tehdit | Kontrol / katman | Doğrulama |
| --- | --- | --- | --- |
| Kritik | Başka müşterinin siparişine erişim; işlem anahtarını tekrar kullanarak veri alma | HttpOnly misafir oturumu, sunucuda sipariş sahipliği, oturuma bağlı idempotency / API + SQLite | İki bağımsız müşteri, kimlik değiştirme ve anahtar tekrar testleri |
| Kritik | Parola ile yönetim yetkisini tek başına kazanma | Argon2id; zorunlu TOTP; kısa ömürlü ön oturum; oturum yenileme / auth | MFA öncesi tüm yönetim yollarının reddi; yanlış ve tekrar kod; süre sonu |
| Yüksek | Personelin yetkisini aşması | Her yönetim isteğinde rol kontrolü / API | Katalog personeli sipariş okuyamaz; sevkiyat personeli fiyat değiştiremez |
| Kritik | Fiyat/stok manipülasyonu, çift sipariş | Sunucu fiyatı; SQLite transaction; şartlı stok güncelleme; idempotency / Store | Sahte fiyat/indirim/toplam, son stok yarışı, rollback, tekrar gönderim |
| Yüksek | CSRF, XSS ve güvensiz taşıma | Origin/Sec-Fetch-Site kontrolü, SameSite, JSON, CSP, TLS denetimi / middleware + React | Kötü origin, güvensiz POST, başlıklar, güvenilmeyen vekil |
| Yüksek | Gizli bilgilerin sızması | HttpOnly çerezler; MFA sırrına AES-GCM; sırların loglanmaması; Vite erişim engelleri | Yanıt/log/içerik testleri; kaynak ve bağımlılık taramaları |
| Yüksek | Yönetim değişikliklerinin izlenememesi | İşlemle birlikte yazılan, uygulamada değiştirilemeyen denetim tablosu / SQLite | Actor/action/target kaydı; değişiklik/silme reddi; rollback |
| Yüksek | Veri kaybı | SQLite snapshot + değişmez yüklemeler; ayrı dizine geri yükleme testi / operasyon | Yedekten sipariş, stok ve görsel bütünlüğü |
| Kritik | Demo ödemenin gerçek ticaret olarak açılması | Üretimde demo sipariş API'si kapalı / sunucu | Üretim siparişi 503; gerçek sağlayıcı kabul testleri ayrı engel |
| Normal | Form/klavye kullanım sorunları, yanıltıcı vaatler | Odak göstergesi, hata ilişkileri, açık prototip bilgisi / React + CSS | Otomatik kontroller; ayrıca mobil/klavye/ekran okuyucu incelemesi gerekli |

## Açık sınırlar

Yerel SQLite dosyasına yazabilen işletim sistemi yöneticisine karşı tablo tetikleyicileri koruma sağlamaz; üretimde bağımsız denetim hedefi gerekir. Tek süreçteki hız sınırı çok sunuculu dağıtımda yeterli değildir; ortak depo veya ağ geçidi gerekir. MFA anahtarı veritabanından ayrı yedeklenmelidir; cihaz kaybı için kimliği doğrulanmış işletmeci kurtarma süreci tasarlanmadan üretim açılmaz. Varsayılan rol eşlemesi eski tam yetkili yöneticiler için korunur; üretim öncesi hesaplar gözden geçirilir.

KVKK, sözleşmeler, ETBİS/İYS, vergi/e-belge, saklama/imha süreleri, gerçek ödeme, iade ve dış veri aktarımı işletme bilgileri ve uzman incelemesi gerektirir. TLS, yedek zamanlaması, bağımsız sızma testi, gerçek kullanıcı performansı ve WCAG 2.2 AA kabulü yalnızca kaynak koddan doğrulanamaz. Durumları kabul raporunda açık tutulur.
