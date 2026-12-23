# Demo ödeme ve Spark

Mağaza, sunucudaki sepet tutarından bir demo ödeme girişimi oluşturur. Olağan ve olağandışı senaryoların geçmişi yapay olarak üretilir. Kart ve iletişim alanları yoktur. Demo deposu mağazanın veritabanından ayrıdır ve sipariş, stok veya tahsilat oluşturmaz.

## Aynı sepette karşılaştırma

Ödeme ekranında **Senaryoları karşılaştır** seçeneği bir demo ödeme girişimi oluşturur. Sunucu sepetin sürümünü ve tutarını doğrular. Spark işçisi aynı tutar ve zaman için altı sentetik senaryoyu bir batch içinde puanlar. Pencere hesaplarında geçmişlerin birbirine karışmaması için her koşul ayrı bir sentetik kimlik kullanır.

| Koşul | Önceki → güncel konum | Son işlemden beri | Geçmiş 1 saatte işlem | 3D Secure |
|---|---|---:|---:|---|
| Olağan (`routine`) | İstanbul → İstanbul | 20 dk | 1 | Frictionless |
| Kontrol (`local`) | İstanbul → İstanbul | 1 dk | 4 | Challenge fail |
| Olağandışı (`unusual`) | İstanbul → Londra | 1 dk | 4 | Challenge fail |
| Ek doğrulama istenmedi (`frictionless`) | İstanbul → İstanbul | 1 dk | 4 | Frictionless |
| Uzun aralık (`longGap`) | İstanbul → İstanbul | 20 dk | 4 | Challenge fail |
| Tek yakın işlem (`oneRecent`) | İstanbul → İstanbul | 1 dk | 1 | Challenge fail |

Tablonun son dört satırında İstanbul kontrolüne göre her seferinde tek koşul değişir. Konum mesafe ve hız özelliklerini birlikte etkiler. 3DS sonucu hem kategorik durum hem de başarısızlık göstergesi olarak modele girer. Ekrandaki fark, yuvarlama öncesi `100 × (senaryo skoru − kontrol skoru)` ile hesaplanan yüzde puandır. Olağan işlem birden çok yönden farklı olduğu için bu dört karşılaştırmaya katılmaz.

İstanbul kontrolü ve ondan türetilen dört senaryoda geçmiş tutarları sırasıyla 620, 780, 720, 120, 95 ve 110 TL'dir. Kontroldeki işlemler 180, 85, 20, 5, 2 ve 1 dakika öncesine aittir. Uzun aralıkta bu süreler 180, 85, 39, 24, 21 ve 20 dakikaya ayarlanır. Tek yakın işlemde 180, 85, 80, 70, 65 ve 1 dakika kullanılır. Böylece geçmişteki toplam işlem sayısı, ortalama ve tutar dağılımı korunur. Spark testi hedef satırdaki sütun farklarını karşılaştırır.

İşçi altı skoru aynı model sürümüyle iletir. API skorları tek veritabanı işlemi içinde saklar. Tekli senaryolar eski yanıt biçimini korur. Karşılaştırma isteğinde `score` olağandışı skordur ve `comparison` altı skoru içerir. Yalnızca girişimin sahibi sonucu okuyabilir. Eski üçlü kayıtlar ölçülmemiş skorlara sıfır atanmadan gösterilir.

## Yerelde mağaza ve Spark'ı birlikte çalıştırma

Linux veya WSL'de Node 24.14+, Python 3.12, Java 17, PySpark 4.0.1 ve NumPy 2.2.6 kullanın. Mağaza bağımlılıkları kurulu olmalı ve `spark-submit` PATH içinde bulunmalıdır. Aşağıdaki ilk komut yalnızca yeni bir model gerektiğinde çalıştırılır. İkinci komuta mevcut modelin yolunu da verebilirsiniz.

```sh
spark-submit --master 'local[2]' fraud_detection_pipeline/demo_batch.py train storage/demo-model --version cozi-try-v1
node scripts/demo-local.mjs storage/demo-model
```

Yerel başlatıcı her açılışta geçici bir veri dizini ve rastgele işçi anahtarı oluşturur. Mağazayı varsayılan olarak `http://127.0.0.1:3000` üzerinde açar. Yönetim yolu `/admin` olur. İşçi yalnızca yerel kuyrukta beş saniyede bir yeni iş arar. Bu aralık sonuç gecikmesi için bir garanti vermez. Sepete ürün ekleyin, **Siparişi Tamamla → Senaryoları karşılaştır → Demo ödemeyi tamamla** yolunu izleyin. Sonuç gelene kadar sayfayı açık tutun. Yeni bir deneme için **Yeni demo ödeme** düğmesini kullanın. Başlatıcıyı durdurmak için Ctrl+C kullanın.

## Tek seferlik batch ile yerel prova

1. Ayrı bir geçici `DATA_DIRECTORY` seçin. `DEMO_FRAUD_ENABLED=true` ve sunucuya özel, en az 32 rastgele bayttan üretilmiş base64url `DEMO_FRAUD_WORKER_KEY` ile mağazayı başlatın. Yerel demo deposu bu dizinde ayrı bir SQLite dosyasıdır.
2. Python 3.12 ve Java 17 ile `python -m pip install pyspark==4.0.1 numpy==2.2.6` çalıştırın. Proje kökünden `spark-submit --master "local[2]" fraud_detection_pipeline/demo_batch.py train storage/demo-model` komutuyla yeni bir model dizini üretin.
3. Mağazada sepete ürün ekleyip demo ödemeyi tamamlayın. İşin ortamına `DEMO_FRAUD_ORIGIN=http://127.0.0.1:3000` ve sunucudakiyle aynı worker anahtarını verin. `spark-submit --master "local[2]" fraud_detection_pipeline/demo_batch.py score storage/demo-model` çalıştırın. Açık checkout ekranında gerçek model çıktısını kontrol edin.

## 13 Aralık 2026 yerel deney kaydı

| Alan | Kayıt |
|---|---|
| Amaç | Aynı demo ödemesinde üç Spark skorunu mağazadan gözlemlemek ve güncel konumun etkisini ayırmak. |
| Hipotez | İstanbul kontrolüne göre Londra koşulunda skor artar. Yorum keşifseldir. |
| Bağımsız değişken | Kontrol ve olağandışı koşulları arasında güncel işlem konumu. |
| Bağımlı değişken | Kalibre edilmiş model skoru ve iki skor arasındaki yüzde puan farkı. |
| Sabitler | Her karşılaştırmada tutar, zaman, model ve kalibratör aynıdır. Kontrol ve Londra için geçmiş, 3DS, işlem kanalı ve iş yeri kategorisi de aynıdır. |
| Veri | `cozi-try-1213-v1` için 50.000 sentetik işlem, seed 42, TRY ölçeği 30. Bu sayı tüm veri kümesini kapsar. Eğitim, kalibrasyon ve değerlendirme zaman sırasıyla ayrılır. |
| Adımlar | Chrome'da 390 × 844 görünümde Doğal Keten Runner (649 TL) ve kargo (75 TL) ile ödeme. Ardından saklanan modelle 724 TL tekrar ölçümü ve ayrı 1.250 TL referans koşumu. |
| Beklenen | Tek girişimde aynı model sürümüyle üç geçerli skor, kontrol edilebilir konum farkı, sipariş ve stok değişikliği olmaması. |
| Gerçekleşen | Her iki tutarda aşağıdaki sonuçlar elde edildi. Tarayıcıdan oluşturulan iş ilk denemede tamamlandı. Geçici mağazada sipariş ve ödeme kaydı sayısı sıfırdı. Dokuz stok hareketinin tamamı başlangıç kaydıydı. |
| Yorum ve sınırlılıklar | Konum değişimi bu geçmişte küçük bir artışla sonuçlandı. Tutarların aynı çıktıyı vermesi diğer tutarlarda aynı sonucu garanti etmez. Sentetik veride normal işlemler İstanbul çevresinde üretilir. Bu koşullar gerçek dünyadaki dağılımı temsil etmez. |
| Geçiş kriteri | Ekran ile veritabanı skorlarının gösterim hassasiyetinde eşleşmesi, 724 TL tekrarında her mutlak farkın 10⁻¹² altında olması ve sipariş/stoğun korunması yerelde doğrulandı. Canlı yayın ve bağımsız genelleme testi ayrı değerlendirilir. |

| Kaynak | Tutar | İstanbul olağan | İstanbul kontrol | Londra | Fark (yüzde puan) |
|---|---:|---:|---:|---:|---:|
| Mağaza ve tekrar ölçümü | 724 TL | %0,040130 | %73,522153 | %73,589882 | +0,067729 |
| Spark referans koşumu | 1.250 TL | %0,040130 | %73,522153 | %73,589882 | +0,067729 |

## 13 Aralık 2026 · Kontrollü karşılaştırma

| Alan | Kayıt |
|---|---|
| Amaç | İstanbul kontrolündeki yüksek skoru hangi değişikliklerin düşürdüğünü incelemek. |
| Hipotez | 3DS'nin ek doğrulama istememesi, aralığın uzaması veya son saatteki işlem sayısının azalması skoru düşürebilir. Bu keşif önceki üçlü gözleme dayanır. |
| Bağımsız değişkenler | İstanbul kontrolüne göre her koşuda konum, 3DS durumu, zaman aralığı veya son saatteki işlem sayısından biri değiştirilir. |
| Bağımlı değişken | Kalibre edilmiş skor ve İstanbul kontrolüne göre yüzde puan farkı. |
| Sabitler | Kayıtlı `cozi-try-1213-v1` modeli ve kalibratörü, hedefin zamanı, her grup içinde sepet tutarı, altı geçmiş tutarı ve sıraları. Model yeniden eğitilmedi. |
| Veri | Mağazada 649 TL ürün ve 75 TL kargodan oluşan 724 TL sepet. Ayrı Spark koşusunda 724 ve 1.250 TL, referans zamanı 1800000000000 ms. |
| Adımlar | Spark testinde hedef sütun farklarını doğrula. Sepette altı koşulu tek işte puanla. Veritabanı ve ekranı aynı modelin doğrudan sonuçlarıyla karşılaştır. 3DS ile süre için ayrıca dört birleşimi ölç. |
| Beklenen sonuç | Her bir değişikliğin etkisi ayrı okunabilmeli. Önceki üç skor aynı kalmalı. |
| Gerçekleşen sonuç | Aşağıdaki altı sonuç iki tutarda da aynı çıktı. 724 TL checkout işi ilk denemede sonuçlandı. Üç yeni koşuldan ikisi kontrol skorunu düşürdü. |
| Yorum ve sınır | Son saatteki işlem sayısının etkisi bu kontrolde sıfırdı. Bu gözlem o özelliğin her koşulda etkisiz olduğunu göstermez. Karşılaştırmalar modelin belirli sentetik girdilere verdiği tepkileri ölçer. |
| Geçiş kriteri | Hedef sütun farkı testleri geçti. 724 TL için altı veritabanı skoru doğrudan Spark sonuçlarıyla 10⁻¹² tolerans içinde eşleşti. Ekranda altısı da görüldü. Sipariş, gerçek ödeme girişimi ve başlangıç dışı stok hareketi oluşmadı. |

| Senaryo | Skor | Kontrole göre fark (yüzde puan) |
|---|---:|---:|
| Olağan | %0,040130 | Birden fazla koşul değişiyor |
| İstanbul kontrolü | %73,522153 | 0 |
| Londra | %73,589882 | +0,067729 |
| 3DS ek doğrulama istemedi | %0,040130 | −73,482023 |
| İşlem aralığı 20 dakika | %0,040130 | −73,482023 |
| Son saatte tek işlem | %73,522153 | 0 |

### 3DS ve süre birlikte değiştiğinde

Ek Spark kontrolünde 724 TL, İstanbul, son saatte dört işlem ve aynı altı geçmiş tutarı sabit tutuldu. `local` ve `longGap` işlem dizilerinin her birinde yalnızca hedefin `three_ds_status` değeri iki farklı şekilde ayarlandı. Özellikler yeniden hesaplandı ve kayıtlı modelle puanlandı.

| Son işlemden geçen süre | 3DS doğrulaması başarısız | 3DS ek doğrulama istemedi |
|---|---:|---:|
| 1 dakika | %73,522153 | %0,040130 |
| 20 dakika | %0,040130 | %0,040130 |

Bu dört birleşim içinde yüksek skor yalnızca bir dakikalık aralık ile başarısız doğrulama birlikteyken görüldü. İki ayrı düşüşü toplamak aynı etkiyi iki kez sayar. Bu ölçümden genel bir kart reddi kuralı çıkarılamaz.

### Veri üreticisinin kurallarına duyarlılık

Normal işlem üreticisi yalnızca İstanbul çevresinde örnek üretir. Normal e-ticaret işlemlerinin 3DS durumu her zaman `frictionless` olur. Bu nedenle başarısız 3DS'nin meşru işlemlerde de görüldüğü bir dağılım bu eğitim setinde temsil edilmez.

Kayıtlı `cozi-try-1213-v1` modeliyle 724 TL tutarında üç karşı örnek ölçüldü. Bir dakika arayla yeniden deneyip 3DS doğrulamasını tamamlayamayan meşru müşteri senaryosu %73,522 aldı. 20 dakika arayla gerçekleştiği varsayılan dolandırıcılık ve ek 3DS doğrulaması istenmeyen dolandırıcılık senaryolarının her biri %0,040 aldı. Etiketler deney varsayımıdır. Bu karşı örneklerin amacı skor sıralamasını zorlamaktır. Örneklerden hata oranı hesaplanmaz.

## Render ve GitHub Actions

1. Test yayını için boş, demo amaçlı bir Turso veritabanı ve yalnızca bu veritabanına ait token hazırlayın. Render'a `DEMO_TURSO_DATABASE_URL`, `DEMO_TURSO_AUTH_TOKEN` ve `DEMO_FRAUD_WORKER_KEY` ekleyin. İzole test servisi için ana servisten ayrı anahtar ve veritabanı kullanın.
2. Workflow varsayılan dala ulaştığında GitHub Actions'ta **Demo fraud batch** işini `train=true` ile başlatın. Başarılı işin run ID'sini `DEMO_FRAUD_MODEL_RUN_ID` deposu değişkenine yazın. Artifact 90 gün saklanır. Süre dolmadan yeni bir model üretip kabul testleri sonrasında run ID'yi değiştirin.
3. GitHub deposunda `DEMO_FRAUD_ORIGIN` değişkenini test servisinin HTTPS origin'ine, `DEMO_FRAUD_WORKER_KEY` secret'ını o servisin anahtarına ayarlayın. Test servisinde `DEMO_FRAUD_ENABLED=true` yapın. Bir test girişimi oluşturup `train=false` ile workflow'u çalıştırın. Analiz sonucunu, iki misafir oturumu arasındaki erişim ayrımını ve mevcut sipariş API'sinin 503 yanıtını doğrulayın.
4. Test ve CI geçtikten sonra ana servis için ayrı demo veritabanı ve anahtar kurun. GitHub origin ve secret değerlerini ana servise yöneltip ana serviste bayrağı etkinleştirin. Render ayarını geri almak için bayrağı kapatıp yeniden dağıtın. Workflow'u durdurmak için GitHub origin değişkenini kaldırın.

İşler 15 dakikalık takvimde tetiklenir. GitHub yoğunluğunda gecikebilir. Her koşuda azami 20 girişim alınır. Başarısız ya da yarım kalan işlem için bir yeniden deneme vardır. Girişimlere 24 saat sonra erişilemez ve sonraki batch çalışmasında eski kayıtlar temizlenir. Demo skoru yalnızca sentetik model çıktısıdır.
