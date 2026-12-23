# Render Free, Turso ve Supabase Storage

Yerelde varsayılan SQLite dosyası ve yerel görsellerdir. Render prototipi Turso libSQL ve yalnızca katalog fotoğraflarına ayrılmış özel Supabase Storage bucket'ı kullanır. Bu sürümde üretim modu demo siparişlerini kapalı tutar.

## İlk prova

1. Birbirinden ayrı test ve prototip libSQL veritabanları ile özel katalog bucket'ları oluştur. Bucket boyut sınırını 5 MiB, izin verilen türleri PNG, JPEG ve WebP olarak ayarla. Prova için gerçek müşteri verisi içermeyen bir SQLite yedeği kullan.
2. Turso bağlantısını ve Supabase ayarlarını çalışma ortamına gizli değer olarak gir. `.env.example` değişken adlarını gösterir. `node server/catalog-transfer.mjs "<yedek-dizini>"` ile kuru koşum yap. Komut mevcut `npm run backup` biçimindeki tamamlanmış yedeği okur. Eksik veya tutarsız dosya varsa düzeltmeden ilerleme.
3. Boş hedefte `node server/catalog-transfer.mjs "<yedek-dizini>" --apply` çalıştır. Bu adım şemayı kurar, görsellere SHA-256 kontrolü uygular ve katalog kayıtlarını tek işlemde yazar. Siparişler, yönetici hesapları, yükleyen kişi metadata'sı ve geçmiş stok hareketleri kopyalanmaz. Bir ağ hatasından sonra aynı yedekle tekrar çalıştır. Aynı adla farklı içerik görülürse üzerine yazma. Tamamlanmamış işlemin yüklediği dosyalar hedefte kalabilir. Aynı yedeğin yeniden denenmesi bunları hash üzerinden doğrular.
4. Ayrı Render Web Service üzerinde `migrate-database` dalındaki doğrulanmış commit'i kullan. Build komutu `npm ci && npm run build`, start komutu `npm run start`, health check yolu `/api/health`, Node sürümü `24.14.0` olsun. İlk provada otomatik deploy kapalı kalsın. `PUBLIC_ORIGIN` Render'ın verdiği tam HTTPS origin, `HOST=0.0.0.0` olsun. `PORT` Render'dan gelir. `DATABASE_BACKEND=turso` ve `IMAGE_STORAGE_BACKEND=supabase` birlikte tanımlanır.
5. `MFA_ENCRYPTION_KEY` ve `ADMIN_SETUP_TOKEN` değerlerini yalnızca sunucu ortamında sakla. Yönetici hesabını yeni ortamda kur ve MFA'yı tamamla. `TRUST_PROXY` mevcut uygulama kuralına göre yalnızca ortamda doğrulanan vekil adreslerini kapsar. HTTPS yönlendirmesi, güvenli çerezler ve istemci IP'sinin uygulamaya doğru ulaşması doğrulanmadan prototipi açma.
6. Katalog ve yönetim ekranlarını masaüstü ve mobilde kontrol et. Harici HTTPS görsel adreslerini browser Network sekmesinden doğrula. Özellikle her renk varyantının doğru görseli yüklediğini ve yönetimden yüklenen yeni fotoğrafın Render restart sonrasında korunduğunu göster. Gerçek Turso bağlantısıyla kurgu sipariş testlerini halka açık olmayan test sürecinde çalıştır.

## Yayın ve geri dönüş

- İlk prototip hedefi için yeni veritabanı ve bucket kullan. Yerelde katalog yazımlarını durdur, yeni yedek al ve aynı aktarım adımlarını uygula. CI, TLS, katalog ve görsel kontrolleri geçtikten sonra Render'daki servis URL'sini paylaş. Geçmiş SQLite yedeği sunucuda veya GitHub'da yayınlanmaz.
- Geri dönüş provasında bulut veritabanının sağlayıcı yedeğiyle aynı tarihe ait bucket nesnelerinin ayrı hedeflerde geri yüklenebildiğini doğrula. Ayrı MFA anahtarı yedeğini erişimi kısıtlanmış yerde tut. Prova başarısızsa kabul kaydını açık bırak.
- Bulutta yazılan yeni kayıtlar için önce yazmayı durdur ve farkları uzlaştır. Eski SQLite dosyasını tek başına geri koymak, sonradan oluşan kayıtları korumaz.

## Şema v4: tablo ve kolon adları

Sunucu ilk açılışta şemayı v4'e yükseltir: `admin_security` → `admin_access`, `session_security` → `session_mfa`, `guest_sessions.token_hash` → `guest_hash`, `uploads.path` → `url`; kullanılmayan `orders.access_token_hash` kolonu ve `order_secret` ayarı silinir. Demo veritabanındaki tutar, zaman ve skor kolonları da yeniden adlandırılır.

- Dağıtımdan önce Turso veritabanının (ve demo veritabanının) yedeğini veya kopyasını alın.
- Eski kod v4 veritabanıyla açılmaz. Geri dönüş için yedeğe dönmek gerekir.
- Dağıtım sırasında hâlâ çalışan eski sunucu hata verebilir; geçişi kısa bir bakım aralığında yapın.
