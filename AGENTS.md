# Web geliştirme standardı

Kullanıcının bağlayıcı gereksinimleri `docs/WEB_SECURITY_STANDARD.md` içindedir; bu projedeki tüm geliştirmelerde uygula. Başlamadan `docs/SECURITY_ARCHITECTURE.md` ve `docs/SECURITY_ACCEPTANCE.md` belgelerindeki kapsamı, tehdit modelini ve açık kabul maddelerini incele.

- Kritik/yüksek açıklar, gerçek ödeme, hukuki uygunluk veya gerekli kabul testleri eksikken gerçek satış yayını yapma.
- Tamamlanan, eksik, doğrulanmamış ve uygulanamaz gereksinimleri kanıtlarıyla ayır. Mevcut testlerin geçmesi üretim güvenliği veya WCAG uygunluğu onayı değildir.
- Gerçek veritabanına test müşterisi/yöneticisi/siparişi ekleme; ayrı geçici veri dizini kullan. Sırları ve müşteri bilgilerini çıktılama.
- MFA veya rol kontrollerine demo atlatması ekleme. Üretimde demo sipariş oluşturma engelini kaldırma.
- Tarayıcıda oturum/erişim anahtarı saklama; fiyat ve yetki kontrollerini sunucuda tut.
- Web geliştirme sonuçlarında localhost mağaza ve yönetim bağlantılarını paylaş. Bağlantıyı çalışan olarak sunmadan önce sunucunun hazır olduğunu HTTP veya tarayıcıyla doğrula; kullanıcıya açılan yerel sunucuyu yanıt sonunda kapatma. Sunucu kapalıysa bunu açıkça belirt.
- Değişikliğe uygun otomatik test, TypeScript kontrolü ve derleme çalıştır; yeni risk doğmadıkça başarılı kontrolleri tekrarlama. Ağ taraması/CI ve tarayıcı sonuçlarını yalnızca gerçekten çalıştırıldığında başarılı olarak raporla.
