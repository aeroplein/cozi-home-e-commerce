# Demo ödeme ve Spark

Mağaza, sunucudaki sepet tutarından bir demo ödeme girişimi oluşturur. Olağan ve olağandışı senaryoların geçmişi yapay olarak üretilir. Kart ve iletişim alanları yoktur. Demo deposu mağazanın veritabanından ayrıdır ve sipariş, stok veya tahsilat oluşturmaz.

## Yerel prova

1. Ayrı bir geçici `DATA_DIRECTORY` seçin. `DEMO_FRAUD_ENABLED=true` ve sunucuya özel, en az 32 rastgele bayttan üretilmiş base64url `DEMO_FRAUD_WORKER_KEY` ile mağazayı başlatın. Yerel demo deposu bu dizinde ayrı bir SQLite dosyasıdır.
2. Python 3.12 ve Java 17 ile `python -m pip install pyspark==4.0.1 numpy==2.2.6` çalıştırın. Proje kökünden `spark-submit --master "local[2]" fraud_detection_pipeline/demo_batch.py train storage/demo-model` komutuyla yeni bir model dizini üretin.
3. Mağazada sepete ürün ekleyip demo ödemeyi tamamlayın. İşin ortamına `DEMO_FRAUD_ORIGIN=http://127.0.0.1:3000` ve sunucudakiyle aynı worker anahtarını verin. `spark-submit --master "local[2]" fraud_detection_pipeline/demo_batch.py score storage/demo-model` çalıştırın. Açık checkout ekranında gerçek model çıktısını kontrol edin.

## Render ve GitHub Actions

1. Test yayını için boş, demo amaçlı bir Turso veritabanı ve yalnızca bu veritabanına ait token hazırlayın. Render'a `DEMO_TURSO_DATABASE_URL`, `DEMO_TURSO_AUTH_TOKEN` ve `DEMO_FRAUD_WORKER_KEY` ekleyin. İzole test servisi için ana servisten ayrı anahtar ve veritabanı kullanın.
2. Workflow varsayılan dala ulaştığında GitHub Actions'ta **Demo fraud batch** işini `train=true` ile başlatın. Başarılı işin run ID'sini `DEMO_FRAUD_MODEL_RUN_ID` deposu değişkenine yazın. Artifact 90 gün saklanır. Süre dolmadan yeni bir model üretip kabul testleri sonrasında run ID'yi değiştirin.
3. GitHub deposunda `DEMO_FRAUD_ORIGIN` değişkenini test servisinin HTTPS origin'ine, `DEMO_FRAUD_WORKER_KEY` secret'ını o servisin anahtarına ayarlayın. Test servisinde `DEMO_FRAUD_ENABLED=true` yapın. Bir test girişimi oluşturup `train=false` ile workflow'u çalıştırın. Analiz sonucunu, iki misafir oturumu arasındaki erişim ayrımını ve mevcut sipariş API'sinin 503 yanıtını doğrulayın.
4. Test ve CI geçtikten sonra ana servis için ayrı demo veritabanı ve anahtar kurun. GitHub origin ve secret değerlerini ana servise yöneltip ana serviste bayrağı etkinleştirin. Render ayarını geri almak için bayrağı kapatıp yeniden dağıtın. Workflow'u durdurmak için GitHub origin değişkenini kaldırın.

İşler 15 dakikalık takvimde tetiklenir. GitHub yoğunluğunda gecikebilir. Her koşuda azami 20 girişim alınır. Başarısız ya da yarım kalan işlem için bir yeniden deneme vardır. Girişimlere 24 saat sonra erişilemez ve sonraki batch çalışmasında eski kayıtlar temizlenir. Demo skoru yalnızca sentetik model çıktısıdır.
