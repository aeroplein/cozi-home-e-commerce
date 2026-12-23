// Turkish source text is the stable lookup key. Order and variant values stay canonical.
export const messages: Record<string, readonly [string, string]> = {
  "Sipariş numarası": ["Order number", "Bestellnummer"],
  "Siparişler yüklenemedi. Yeniden deneyin.": [
    "Orders could not be loaded. Try again.",
    "Bestellungen konnten nicht geladen werden. Versuchen Sie es erneut.",
  ],
  "Bu tarayıcıdaki demo siparişler": [
    "Demo orders in this browser",
    "Demo-Bestellungen in diesem Browser",
  ],
  "MİSAFİR OTURUMU · 7 GÜN": ["GUEST SESSION · 7 DAYS", "GASTSITZUNG · 7 TAGE"],
  "Ayrı bir adres defteri yoktur. Demo adresiniz ilgili siparişin ayrıntılarında gösterilir.":
    [
      "There is no separate address book. Your demo address appears in the corresponding order details.",
      "Es gibt kein separates Adressbuch. Ihre Demo-Adresse steht in den jeweiligen Bestelldetails.",
    ],
  "Çıkış tamamlanamadı. Yeniden deneyin.": [
    "Sign-out failed. Try again.",
    "Abmeldung fehlgeschlagen. Versuchen Sie es erneut.",
  ],
  "Bu tarayıcıdaki sipariş erişimini kapat": [
    "End order access in this browser",
    "Bestellzugriff in diesem Browser beenden",
  ],
  "Prototip mağaza · Gerçek satış yapılmaz": [
    "Prototype store · No real sales",
    "Prototyp-Shop · Keine echten Verkäufe",
  ],
  "Demo fiyatlar ve stoklar": [
    "Demo prices and stock",
    "Demo-Preise und Bestände",
  ],
  "Yalnızca kurgu bilgiler kullanın": [
    "Use fictional details only",
    "Nur fiktive Angaben verwenden",
  ],
  "Prototip Koleksiyon": ["Prototype Collection", "Prototyp-Kollektion"],
  "Kargo tutarları ve teslimat tarihleri demo içindir. Gerçek gönderim yapılmaz.":
    [
      "Shipping costs and delivery dates are simulated. No real shipments are made.",
      "Versandkosten und Liefertermine sind simuliert. Es erfolgen keine echten Sendungen.",
    ],
  "Demo İade Bilgisi": [
    "Demo Return Information",
    "Demo-Rückgabeinformationen",
  ],
  "Gerçek satış ve iade hizmeti sunulmaz. Canlı mağaza koşulları henüz belirlenmemiştir.":
    [
      "No real sales or return services are provided. Live store terms have not been established.",
      "Es werden keine echten Verkäufe oder Rückgaben angeboten. Die Bedingungen für einen echten Shop stehen noch nicht fest.",
    ],
  "Demo Ödeme": ["Demo payment", "Demo-Zahlung"],
  "Yalnızca kurgu iletişim ve adres bilgileri kullanın. Gerçek sipariş, teslimat veya tahsilat yapılmaz.":
    [
      "Use fictional contact and address details only. No real orders, deliveries or charges are made.",
      "Verwenden Sie nur fiktive Kontakt- und Adressdaten. Es erfolgen keine echten Bestellungen, Lieferungen oder Abbuchungen.",
    ],
  "Kapıda ödeme yalnızca demo olarak kaydedilir; gerçek teslimat yapılmaz.": [
    "Cash on delivery is recorded as a demo only; no actual delivery takes place.",
    "Nachnahme wird nur als Demo erfasst; es erfolgt keine tatsächliche Lieferung.",
  ],
  "Bu işlem yalnızca demo sipariş kaydı oluşturur. Gerçek satış sözleşmesi veya tahsilat oluşturmaz.":
    [
      "This creates a demo order only. It does not create a real sales contract or charge.",
      "Dies erstellt nur eine Demo-Bestellung. Es entsteht kein echter Kaufvertrag und keine Abbuchung.",
    ],
  "Prototip ve veri bilgileri": [
    "Prototype and data information (Turkish)",
    "Prototyp- und Dateninformationen (Türkisch)",
  ],
  "Teslimat ve iade işlemleri demo kapsamındadır.": [
    "Delivery and returns are simulated.",
    "Lieferung und Rückgabe sind simuliert.",
  ],
  "Gerçek satış yapılmaz.": [
    "No real sales take place.",
    "Es finden keine echten Verkäufe statt.",
  ],
  "Bülten kaydı henüz açık değil; e-posta toplanmaz.": [
    "Newsletter registration is not open; no email addresses are collected.",
    "Die Newsletter-Anmeldung ist noch nicht geöffnet; es werden keine E-Mail-Adressen erfasst.",
  ],
  "Cozi Home · Sofra Seçkisi": [
    "Cozi Home · Table Collection",
    "Cozi Home · Tischkollektion",
  ],
  Önizleme: ["Preview", "Vorschau"],
  "Seramik Kupa": ["Ceramic Mug", "Keramikbecher"],
  Keten: ["Linen", "Leinen"],
  "Kokulu Mum": ["Scented Candle", "Duftkerze"],
  "Yatak Örtüsü": ["Bedspread", "Bettüberwurf"],
  "Sipariş sonucu doğrulanamadı. Yeniden kontrol edin.": [
    "The order result could not be confirmed. Please check again.",
    "Das Bestellergebnis konnte nicht bestätigt werden. Bitte prüfen Sie erneut.",
  ],
  "Bu simülasyonda para çekilmez ve sipariş oluşturulmaz.": ["This simulation does not charge money or create an order.", "Bei dieser Simulation wird kein Geld abgebucht und keine Bestellung erstellt."],
  "Demo ödeme şu anda kullanılamıyor.": ["Demo payment is currently unavailable.", "Die Demo-Zahlung ist derzeit nicht verfügbar."],
  "Sepet değişti. Sepete dönüp tekrar deneyin.": ["Your cart changed. Return to the cart and try again.", "Ihr Warenkorb wurde geändert. Kehren Sie zum Warenkorb zurück und versuchen Sie es erneut."],
  "Demo senaryosu": ["Demo scenario", "Demo-Szenario"],
  "Senaryoları karşılaştır": ["Compare scenarios", "Szenarien vergleichen"],
  "Spark, aynı sepet tutarı ve aynı modelle altı senaryoyu puanlar. Önceki işlem her senaryoda İstanbul’dadır.": [
    "Spark scores six scenarios using the same cart total and model. In each scenario, the previous transaction took place in Istanbul.",
    "Spark bewertet sechs Szenarien mit demselben Warenkorbwert und Modell. Die vorherige Transaktion fand jeweils in Istanbul statt.",
  ],
  "İstanbul · Olağan işlem": ["Istanbul · Routine transaction", "Istanbul · Gewöhnliche Transaktion"],
  "İstanbul · Kontrol": ["Istanbul · Control", "Istanbul · Kontrollfall"],
  "Londra · Olağandışı işlem": ["London · Unusual transaction", "London · Ungewöhnliche Transaktion"],
  "20 dk ara · Son saatte 1 işlem · 3DS ek doğrulama istemedi": [
    "20 min gap · 1 transaction in the past hour · No 3DS challenge",
    "20 Min. Abstand · 1 Transaktion in der letzten Stunde · Keine zusätzliche 3DS-Prüfung",
  ],
  "1 dk ara · Son saatte 4 işlem · 3DS doğrulaması başarısız": [
    "1 min gap · 4 transactions in the past hour · 3DS challenge failed",
    "1 Min. Abstand · 4 Transaktionen in der letzten Stunde · 3DS-Prüfung fehlgeschlagen",
  ],
  "Londra − İstanbul (kontrol) · {delta} yüzde puan": [
    "London − Istanbul (control) · {delta} percentage points",
    "London − Istanbul (Kontrollfall) · {delta} Prozentpunkte",
  ],
  "İstanbul kontrolüne göre değişim": ["Change from the Istanbul control", "Abweichung vom Istanbuler Kontrollfall"],
  "Her karşılaştırmada yalnızca belirtilen koşul değişir.": [
    "Only the stated condition changes in each comparison.",
    "Bei jedem Vergleich ändert sich nur die angegebene Bedingung.",
  ],
  "3DS ek doğrulama istemedi": ["No 3DS challenge", "Keine zusätzliche 3DS-Prüfung"],
  "İşlem aralığı 1 dk yerine 20 dk": ["20 min gap instead of 1 min", "20 Min. Abstand statt 1 Min."],
  "Son saatte 4 yerine 1 işlem": ["1 transaction in the past hour instead of 4", "1 statt 4 Transaktionen in der letzten Stunde"],
  "{delta} yüzde puan": ["{delta} percentage points", "{delta} Prozentpunkte"],
  "Model sürümü": ["Model version", "Modellversion"],
  "Yeni demo ödeme": ["New demo payment", "Neue Demo-Zahlung"],
  "Olağan işlem": ["Routine transaction", "Gewöhnliche Transaktion"],
  "Olağandışı işlem": ["Unusual transaction", "Ungewöhnliche Transaktion"],
  "Demo ödemeyi tamamla": ["Complete demo payment", "Demo-Zahlung abschließen"],
  "Demo ödeme tamamlandı": ["Demo payment completed", "Demo-Zahlung abgeschlossen"],
  "Demo hazırlanıyor…": ["Preparing the demo…", "Demo wird vorbereitet…"],
  "Analiz bekleniyor. Sonuç hazır olduğunda burada görünecek.": ["Analysis pending. The result will appear here when ready.", "Die Analyse steht noch aus. Das Ergebnis wird hier angezeigt."],
  "Analiz tamamlanamadı.": ["Analysis could not be completed.", "Die Analyse konnte nicht abgeschlossen werden."],
  "Sentetik demo risk skoru": ["Synthetic demo risk score", "Synthetischer Demo-Risikowert"],
  "Sipariş Sonucunu Kontrol Et": [
    "Check Order Result",
    "Bestellergebnis prüfen",
  ],
  "Tümünü Gör ({count})": ["View All ({count})", "Alle ansehen ({count})"],
  "{count} Model": ["{count} Styles", "{count} Modelle"],
  "Mağaza Yönetimi": ["Store Management", "Shop-Verwaltung"],
  "Katalog yükleniyor...": ["Loading catalog...", "Katalog wird geladen ..."],
  "Katalog yüklenemedi.": [
    "The catalog could not be loaded.",
    "Der Katalog konnte nicht geladen werden.",
  ],
  "Tekrar Dene": ["Try Again", "Erneut versuchen"],
  "Ürün artık satışta değil.": [
    "This product is no longer available.",
    "Dieses Produkt ist nicht mehr verfügbar.",
  ],
  "Seçilen ürün veya varyant stokta yok.": [
    "This product or variant is out of stock.",
    "Dieses Produkt oder diese Variante ist nicht auf Lager.",
  ],
  "Seçilen adet için yeterli stok yok.": [
    "There is not enough stock for this quantity.",
    "Für diese Menge ist nicht genug Bestand vorhanden.",
  ],
  "Sepetiniz boş. Sipariş oluşturmak için ürün ekleyin.": [
    "Your cart is empty. Add a product to place an order.",
    "Ihr Warenkorb ist leer. Fügen Sie ein Produkt hinzu.",
  ],
  "Ürün fiyatı değişti. Sepeti yenileyip tutarı kontrol edin.": [
    "The price has changed. Refresh the cart and review the total.",
    "Der Preis hat sich geändert. Aktualisieren Sie den Warenkorb und prüfen Sie die Summe.",
  ],
  "Sepetteki ürün veya varyant artık satışta değil.": [
    "An item or variant in your cart is no longer available.",
    "Ein Artikel oder eine Variante im Warenkorb ist nicht mehr verfügbar.",
  ],
  "Sipariş oluşturulamadı. Tekrar deneyin.": [
    "The order could not be created. Please try again.",
    "Die Bestellung konnte nicht erstellt werden. Bitte versuchen Sie es erneut.",
  ],
  "Geçerli bir Türkiye telefon numarası girin.": [
    "Enter a valid Turkish phone number.",
    "Geben Sie eine gültige türkische Telefonnummer ein.",
  ],
  "Açık adres ve beş haneli posta kodunu kontrol edin.": [
    "Check the street address and five-digit postal code.",
    "Prüfen Sie die Adresse und die fünfstellige Postleitzahl.",
  ],
  "Henüz yayınlanmış ürün yok.": [
    "No products have been published yet.",
    "Es wurden noch keine Produkte veröffentlicht.",
  ],
  Kargoda: ["Shipped", "Versandt"],
  "Teslim edildi": ["Delivered", "Zugestellt"],
  "İptal edildi": ["Cancelled", "Storniert"],
  "Sipariş bulunamadı.": ["Order not found.", "Bestellung nicht gefunden."],
  "Sipariş #{id}: {status}. Tahmini teslimat: {delivery}.": [
    "Order #{id}: {status}. Estimated delivery: {delivery}.",
    "Bestellung #{id}: {status}. Voraussichtliche Lieferung: {delivery}.",
  ],
  "Ödeme teslimatta alınacak · Demo": [
    "Payment due on delivery · Demo",
    "Zahlung bei Lieferung · Demo",
  ],
  Dil: ["Language", "Sprache"],
  "Cozi Home — Ev & Dekorasyon": [
    "Cozi Home — Home & Decor",
    "Cozi Home — Wohnen & Dekoration",
  ],
  "Kupalar, kokulu mumlar ve doğal dokulu ev tekstili. Cozi Home ile evinize sıcak bir dokunuş.":
    [
      "Mugs, scented candles and naturally textured home textiles. Bring warmth home with Cozi Home.",
      "Becher, Duftkerzen und natürlich strukturierte Heimtextilien. Wärme für Ihr Zuhause mit Cozi Home.",
    ],
  Koleksiyon: ["Collection", "Kollektion"],
  "Yeni Gelen Parçalar": ["New Arrivals", "Neu eingetroffen"],
  "Tümünü Gör (12)": ["View All (12)", "Alle ansehen (12)"],
  "İstanbul içi 48 saatte teslimat": [
    "Delivery within Istanbul in 48 hours",
    "Lieferung in Istanbul innerhalb von 48 Stunden",
  ],
  "1.500 ₺ üzeri kargo ücretsiz": [
    "Free shipping on orders of TRY 1,500 or more",
    "Kostenloser Versand ab 1.500 TRY",
  ],
  "14 gün koşulsuz iade hakkı": ["14-day returns", "14 Tage Rückgaberecht"],
  "Duyuruyu kapat": ["Dismiss announcement", "Hinweis schließen"],
  "Tüm Seçki": ["All Products", "Alle Produkte"],
  Çantalar: ["Bags", "Taschen"],
  "Ses & Kulaklık": ["Audio & Headphones", "Audio & Kopfhörer"],
  Gözlükler: ["Eyewear", "Brillen"],
  Saatler: ["Watches", "Uhren"],
  "Tasarım Objeleri": ["Design Objects", "Designobjekte"],
  Objeler: ["Objects", "Objekte"],
  "Cozi Home Ana Sayfa": ["Cozi Home Home", "Cozi Home Startseite"],
  "Ürün Ara": ["Search products", "Produkte suchen"],
  "Katalogda Ara": ["Search the catalog", "Katalog durchsuchen"],
  "Hesap ve Sipariş Takibi": [
    "Account and order tracking",
    "Konto und Bestellverfolgung",
  ],
  "Hesap & Sipariş Takibi": [
    "Account & Order Tracking",
    "Konto & Bestellverfolgung",
  ],
  Hesap: ["Account", "Konto"],
  Sepet: ["Cart", "Warenkorb"],
  "Menüyü kapat": ["Close menu", "Menü schließen"],
  "Menüyü aç": ["Open menu", "Menü öffnen"],
  "Alışveriş Sepeti ({count} ürün)": [
    "Shopping cart ({count} items)",
    "Warenkorb ({count} Artikel)",
  ],
  "2026 Güz & Kış Seçkisi": [
    "Autumn & Winter 2026 Collection",
    "Herbst- & Winterkollektion 2026",
  ],
  "Küçük dokunuşlar, sıcacık bir ev.": [
    "Little touches, a warmer home.",
    "Kleine Akzente, ein warmes Zuhause.",
  ],
  "Sevdiğin kupada bir kahve, masanda doğal keten, akşamına eşlik eden bir mum. Evde iyi hissettiren sade ve güzel parçalar.":
    [
      "Coffee in your favourite mug, natural linen on the table, a candle for the evening. Simple, beautiful pieces that make home feel good.",
      "Kaffee im Lieblingsbecher, Naturleinen auf dem Tisch, eine Kerze am Abend. Schlichte, schöne Stücke zum Wohlfühlen.",
    ],
  "Koleksiyonu Keşfet": ["Explore the Collection", "Kollektion entdecken"],
  "Haftanın Seçkisi": ["Pick of the Week", "Auswahl der Woche"],
  "Doğal Dokular": ["Natural Textures", "Natürliche Texturen"],
  "Koşulsuz 14 Gün İade": ["14-Day Returns", "14 Tage Rückgaberecht"],
  "Özenli Paketleme": ["Careful Packaging", "Sorgfältige Verpackung"],
  "Cozi Home Ev Koleksiyonu": [
    "Cozi Home Collection",
    "Cozi Home Wohnkollektion",
  ],
  "Öne Çıkan Parça": ["Featured Piece", "Ausgewähltes Stück"],
  "Detayı incele": ["View details", "Details ansehen"],
  "COZI HOME · EVDE GÜZEL": ["COZI HOME · AT HOME", "COZI HOME · ZU HAUSE"],
  İSTANBUL: ["ISTANBUL", "ISTANBUL"],
  '"Evi ev yapan küçük şeyler."': [
    "“The little things that make a home.”",
    "„Die kleinen Dinge, die ein Zuhause ausmachen.“",
  ],
  "Kategorileri Keşfet": ["Explore Categories", "Kategorien entdecken"],
  Kürasyon: ["Curated Selection", "Kuratierte Auswahl"],
  "Kategorilere Göre Keşfedin": [
    "Explore by Category",
    "Nach Kategorie entdecken",
  ],
  "Tüm Seçkiyi Gör (12)": [
    "View All Products (12)",
    "Alle Produkte ansehen (12)",
  ],
  "3 Model": ["3 Styles", "3 Modelle"],
  "2 Model": ["2 Styles", "2 Modelle"],
  "Doğal İtalyan derileri ve mumlu pamuk kanvas": [
    "Natural Italian leather and waxed cotton canvas",
    "Naturbelassenes italienisches Leder und gewachstes Baumwollcanvas",
  ],
  "Berilyum sürücüler ve tornalanmış masif pirinç": [
    "Beryllium drivers and turned solid brass",
    "Beryllium-Treiber und gedrehtes Massivmessing",
  ],
  "İtalyan selüloz asetat ve Japon titanyumu": [
    "Italian cellulose acetate and Japanese titanium",
    "Italienisches Celluloseacetat und japanisches Titan",
  ],
  "Mekanik otomatik kalibre ve safir camlar": [
    "Automatic mechanical movements and sapphire crystals",
    "Mechanische Automatikwerke und Saphirglas",
  ],
  "Afyon traverteni, şamotlu seramik ve doğal mum": [
    "Afyon travertine, stoneware and natural wax",
    "Afyon-Travertin, Steinzeug und natürliches Wachs",
  ],
  "Sepete Ekle": ["Add to Cart", "In den Warenkorb"],
  Seçki: ["Curated", "Ausgewählt"],
  Swap: ["Preview", "Vorschau"],
  " (Tükendi)": [" (Sold out)", " (Ausverkauft)"],
  "{product} ({color}) ürününü sepete hızlı ekle": [
    "Quick add {product} ({color}) to cart",
    "{product} ({color}) schnell zum Warenkorb hinzufügen",
  ],
  "{color}{status} — Renk varyasyonunu görmek için tıkla": [
    "{color}{status} — Click to preview this color",
    "{color}{status} — Klicken, um diese Farbe anzusehen",
  ],
  "{product} ürününü sepetten çıkar": [
    "Remove {product} from cart",
    "{product} aus dem Warenkorb entfernen",
  ],
  "Katalog & Seçkiler": ["Catalog & Collections", "Katalog & Kollektionen"],
  "parça listeleniyor": ["items listed", "Artikel angezeigt"],
  "Bu seçkide ara...": [
    "Search this collection...",
    "Diese Kollektion durchsuchen...",
  ],
  "Fiyat Aralığı": ["Price Range", "Preisspanne"],
  "Fiyat: Tümü": ["Price: All", "Preis: Alle"],
  "1.000 ₺ altı": ["Under TRY 1,000", "Unter 1.000 TRY"],
  "1.000 ₺ – 2.500 ₺": ["TRY 1,000–2,500", "1.000–2.500 TRY"],
  "2.500 ₺ – 5.000 ₺": ["TRY 2,500–5,000", "2.500–5.000 TRY"],
  "5.000 ₺ üzeri": ["Over TRY 5,000", "Über 5.000 TRY"],
  "Sadece Stoktakiler": ["In Stock Only", "Nur verfügbare Artikel"],
  "Özel Seçki": ["Curated Picks", "Besondere Auswahl"],
  Filtrele: ["Filter", "Filtern"],
  "(Aktif)": ["(Active)", "(Aktiv)"],
  "Ürünleri Sırala": ["Sort products", "Produkte sortieren"],
  "Öne Çıkanlar (Kürasyon)": ["Featured Picks", "Empfehlungen"],
  "En Yeniler": ["Newest", "Neueste"],
  "Fiyat: Düşükten Yükseğe": ["Price: Low to High", "Preis: aufsteigend"],
  "Fiyat: Yüksekten Düşüğe": ["Price: High to Low", "Preis: absteigend"],
  "Aktif Filtreler:": ["Active Filters:", "Aktive Filter:"],
  "Kategoriyi kaldır": ["Remove category", "Kategorie entfernen"],
  'Arama: "': ['Search: "', 'Suche: "'],
  "Aramayı kaldır": ["Remove search", "Suche entfernen"],
  "Fiyat filtresini kaldır": ["Remove price filter", "Preisfilter entfernen"],
  Stoktakiler: ["In Stock", "Verfügbar"],
  "Stok filtresini kaldır": [
    "Remove stock filter",
    "Verfügbarkeitsfilter entfernen",
  ],
  "Seçki filtresini kaldır": [
    "Remove curated filter",
    "Auswahlfilter entfernen",
  ],
  "Tümünü Sıfırla": ["Reset All", "Alles zurücksetzen"],
  "Eşleşen Ürün Bulunamadı": [
    "No Matching Products",
    "Keine passenden Produkte",
  ],
  "Uyguladığınız arama kriteri veya fiyat aralığında şu an için ürün bulunmuyor.":
    [
      "No products match your search or price range.",
      "Keine Produkte entsprechen Ihrer Suche oder Preisspanne.",
    ],
  "Filtreleri Temizle": ["Clear Filters", "Filter löschen"],
  Filtreler: ["Filters", "Filter"],
  "Filtreleri kapat": ["Close filters", "Filter schließen"],
  Tümü: ["All", "Alle"],
  Özellikler: ["Features", "Eigenschaften"],
  "Sadece Stoktaki Ürünler": [
    "In-Stock Products Only",
    "Nur verfügbare Produkte",
  ],
  "Cozi Home Özel Seçkisi": [
    "Cozi Home Curated Selection",
    "Cozi Home Sonderauswahl",
  ],
  "Sonuçları Gör (": ["View Results (", "Ergebnisse ansehen ("],
  "Filtreleri Sıfırla": ["Reset Filters", "Filter zurücksetzen"],
  "Stüdyo Görünümü": ["Studio View", "Studioansicht"],
  "Detay & Açı": ["Detail & Angle", "Details & Perspektive"],
  "Kullanım Ölçeği": ["Lifestyle View", "Ansicht im Alltag"],
  "Kataloga Dön": ["Back to Catalog", "Zurück zum Katalog"],
  "EVDE GÖRÜNÜM": ["AT HOME", "IM WOHNRAUM"],
  Ölçek: ["Scale", "Maßstab"],
  "Boyut ve Malzeme Detayları": [
    "Dimensions & Materials",
    "Maße & Materialien",
  ],
  "Ölçüler:": ["Dimensions:", "Maße:"],
  "Menşei:": ["Origin:", "Herkunft:"],
  "Materyal:": ["Material:", "Material:"],
  "Küratör Seçimi": ["Curator’s Pick", "Kuratierte Empfehlung"],
  "KDV Dahil": ["VAT Included", "Inkl. MwSt."],
  "Renk Seçimi:": ["Color:", "Farbe:"],
  "Bu renk geçici olarak tükendi": [
    "This color is temporarily sold out",
    "Diese Farbe ist vorübergehend ausverkauft",
  ],
  "Renk: {color}": ["Color: {color}", "Farbe: {color}"],
  "Adet azalt": ["Decrease quantity", "Menge verringern"],
  "Adet artır": ["Increase quantity", "Menge erhöhen"],
  "Stokta Bulunmuyor": ["Out of Stock", "Nicht verfügbar"],
  ") sepete eklendi!": [
    ") added to your cart!",
    ") zum Warenkorb hinzugefügt!",
  ],
  "Ücretsiz ve Hızlı Gönderim": [
    "Fast & Free Shipping",
    "Schneller & kostenloser Versand",
  ],
  "1.500 ₺ üzeri siparişlerde kargo ücretsizdir. İstanbul içi siparişler 48 saatte, diğer iller 2-3 iş gününde adrese teslim edilir.":
    [
      "Shipping is free on orders of TRY 1,500 or more. Delivery takes 48 hours within Istanbul and 2–3 business days elsewhere in Turkey.",
      "Kostenloser Versand ab 1.500 TRY. Lieferung innerhalb von 48 Stunden in Istanbul und in 2–3 Werktagen im übrigen Teil der Türkei.",
    ],
  "14 Gün Koşulsuz İade": ["14-Day Returns", "14 Tage Rückgaberecht"],
  "Kullanılmamış ve orijinal ambalajındaki tüm ürünleri 14 gün içinde ücretsiz kargo ile iade edebilirsiniz.":
    [
      "Unused products in their original packaging may be returned within 14 days with free return shipping.",
      "Unbenutzte Produkte in Originalverpackung können innerhalb von 14 Tagen kostenlos zurückgesendet werden.",
    ],
  "Ürün Bakımı": ["Product Care", "Pflegehinweise"],
  "Ürününüzü uzun süre keyifle kullanmak için:": [
    "To enjoy your product for longer:",
    "Damit Sie lange Freude an Ihrem Produkt haben:",
  ],
  "Tamamlayıcı Parçalar": ["Complementary Pieces", "Passende Ergänzungen"],
  "Birlikte Düşünülenler": ["You May Also Like", "Das könnte Ihnen gefallen"],
  "Alışveriş Sepeti": ["Shopping Cart", "Warenkorb"],
  "Alışveriş Sepetiniz": ["Your Shopping Cart", "Ihr Warenkorb"],
  "Sepeti kapat": ["Close cart", "Warenkorb schließen"],
  "Ücretsiz kargoya": ["Only", "Noch"],
  kaldı: ["until free shipping", "bis zum kostenlosen Versand"],
  "Tebrikler! Siparişinizde": [
    "Congratulations! Your order qualifies for",
    "Glückwunsch! Ihre Bestellung erhält",
  ],
  "kargo ücretsiz": ["free shipping", "kostenlosen Versand"],
  "Ürünü çıkar": ["Remove item", "Artikel entfernen"],
  "Renk:": ["Color:", "Farbe:"],
  "Sepetiniz Henüz Boş": ["Your Cart Is Empty", "Ihr Warenkorb ist leer"],
  "Kupalar, mumlar ve ev tekstili koleksiyonumuza göz atmaya ne dersiniz?": [
    "Explore our mugs, candles and home textiles.",
    "Entdecken Sie unsere Becher, Kerzen und Heimtextilien.",
  ],
  "Koleksiyonu İncele": ["Browse the Collection", "Kollektion ansehen"],
  "Ara Toplam": ["Subtotal", "Zwischensumme"],
  "Kargo Ücreti": ["Shipping", "Versandkosten"],
  ÜCRETSİZ: ["FREE", "KOSTENLOS"],
  "Genel Toplam": ["Total", "Gesamtsumme"],
  "Siparişi Tamamla": ["Checkout", "Zur Kasse"],
  "Demo sipariş akışı · Gerçek kart bilgisi istenmez": [
    "Demo checkout · No real card details required",
    "Demo-Bestellung · Keine echten Kartendaten erforderlich",
  ],
  "Sepete Dön": ["Back to Cart", "Zurück zum Warenkorb"],
  "Güvenli Demo Ödeme": ["Secure Demo Checkout", "Sichere Demo-Kasse"],
  "Demo Ödeme — Gerçek Para Çekilmez": [
    "Demo Checkout — No Real Charges",
    "Demo-Kasse — Keine echte Abbuchung",
  ],
  "Bu mağaza, portfolyo çalışması ve sahtecilik (fraud detection) prototipi için tasarlanmıştır. Gerçek banka veya kredi kartı bilginiz talep edilmez.":
    [
      "This store is an e-commerce portfolio prototype. No real bank or credit card details are requested.",
      "Dieser Shop ist ein E-Commerce-Prototyp für ein Portfolio. Es werden keine echten Bank- oder Kreditkartendaten abgefragt.",
    ],
  "İletişim Bilgileri (Misafir Alışverişi)": [
    "Contact Details (Guest Checkout)",
    "Kontaktdaten (Gastbestellung)",
  ],
  "Ad ve Soyad *": ["Full Name *", "Vor- und Nachname *"],
  "Örn: Pelin Zeynep Kaya": ["e.g. Alex Taylor", "z. B. Alex Müller"],
  "E-posta Adresi *": ["Email Address *", "E-Mail-Adresse *"],
  "Telefon Numarası *": ["Phone Number *", "Telefonnummer *"],
  "Teslimat Adresi": ["Delivery Address", "Lieferadresse"],
  "Açık Adres (Cadde, Mahalle, Sokak, No, Daire) *": [
    "Street Address (Street, Building, Apartment) *",
    "Straße, Hausnummer und Wohnung *",
  ],
  "Şehir *": ["City *", "Stadt *"],
  "İlçe *": ["District *", "Stadtbezirk *"],
  "Örn: Şişli / Çankaya": ["e.g. Şişli / Çankaya", "z. B. Şişli / Çankaya"],
  "Posta Kodu *": ["Postal Code *", "Postleitzahl *"],
  "Ödeme Yöntemi Seçimi": ["Payment Method", "Zahlungsart"],
  "Kredi / Banka Kartı (Simülasyon Modu)": [
    "Credit / Debit Card (Simulation)",
    "Kredit- / Debitkarte (Simulation)",
  ],
  'Kart bilgisi girmeniz gerekmez. "Siparişi Onayla" butonuna bastığınızda ödeme başarılı olarak simüle edilir.':
    [
      "No card details are needed. Selecting “Confirm Order” simulates a successful payment.",
      "Es werden keine Kartendaten benötigt. „Bestellung bestätigen“ simuliert eine erfolgreiche Zahlung.",
    ],
  "Kapıda Ödeme (Nakit veya POS ile)": [
    "Payment on Delivery (Cash or Card)",
    "Zahlung bei Lieferung (bar oder mit Karte)",
  ],
  "Paket teslimatında kuryeye nakit veya temassız kredi kartı ile güvenle ödeyebilirsiniz.":
    [
      "This demo simulates cash or card payment on delivery.",
      "Diese Demo simuliert eine Bar- oder Kartenzahlung bei Lieferung.",
    ],
  "Kuryeye Sipariş Notu (İsteğe Bağlı)": [
    "Delivery Note (Optional)",
    "Lieferhinweis (optional)",
  ],
  "Örn: Zili çalmayınız, kapıya bırakınız.": [
    "e.g. Please leave at the door.",
    "z. B. Bitte vor der Tür abstellen.",
  ],
  "Siparişiniz Doğrulanıyor...": [
    "Processing Your Order...",
    "Ihre Bestellung wird verarbeitet ...",
  ],
  "Siparişi Onayla ·": ["Confirm Order ·", "Bestellung bestätigen ·"],
  "Siparişi onaylayarak Mesafeli Satış Sözleşmesi'ni kabul etmiş olursunuz.": [
    "Demo order only. No purchase contract or real payment is created.",
    "Nur eine Demo-Bestellung. Es entstehen kein Kaufvertrag und keine echte Zahlung.",
  ],
  "Sipariş Özeti": ["Order Summary", "Bestellübersicht"],
  Kalem: ["items", "Positionen"],
  "· Adet:": ["· Qty:", "· Menge:"],
  "Kargo Teslimatı": ["Shipping", "Versand"],
  "Ödenecek Tutar": ["Total Due", "Gesamtbetrag"],
  "Cozi Home SİPARİŞ ÖZETİ": [
    "Cozi Home ORDER SUMMARY",
    "Cozi Home BESTELLÜBERSICHT",
  ],
  "TRY · KDV DAHİL": ["TRY · VAT INCLUDED", "TRY · INKL. MWST."],
  "Lütfen geçerli bir ad ve soyad girin.": [
    "Please enter your full name.",
    "Bitte geben Sie Ihren Vor- und Nachnamen ein.",
  ],
  "Geçerli bir e-posta adresi yazın (örn. isim@ornek.com).": [
    "Enter a valid email address (e.g. name@example.com).",
    "Geben Sie eine gültige E-Mail-Adresse ein (z. B. name@beispiel.de).",
  ],
  "Geçerli bir telefon numarası girin (en az 10 hane).": [
    "Enter a valid phone number (at least 10 digits).",
    "Geben Sie eine gültige Telefonnummer ein (mindestens 10 Ziffern).",
  ],
  "Lütfen mahalle, sokak ve bina numarası içeren açık adres yazın.": [
    "Enter a complete address including street and building number.",
    "Geben Sie eine vollständige Adresse mit Straße und Hausnummer ein.",
  ],
  "Lütfen şehir seçin.": [
    "Please select a city.",
    "Bitte wählen Sie eine Stadt.",
  ],
  "Lütfen ilçe girin.": [
    "Please enter a district.",
    "Bitte geben Sie einen Stadtbezirk ein.",
  ],
  "Lütfen geçerli bir posta kodu girin.": [
    "Please enter a valid postal code.",
    "Bitte geben Sie eine gültige Postleitzahl ein.",
  ],
  "Siparişiniz Başarıyla Alındı": [
    "Your Demo Order Is Confirmed",
    "Ihre Demo-Bestellung wurde bestätigt",
  ],
  "Teşekkür Ederiz,": ["Thank You,", "Vielen Dank,"],
  "Sipariş onayınız ve detaylar": [
    "Demo order details for",
    "Demo-Bestelldetails für",
  ],
  "adresine iletildi.": [
    "are shown below. No email has been sent.",
    "finden Sie unten. Es wurde keine E-Mail versendet.",
  ],
  "Cozi Home SİPARİŞ BİLGİLERİ": [
    "Cozi Home ORDER DETAILS",
    "Cozi Home BESTELLDETAILS",
  ],
  "SİPARİŞ NUMARASI": ["ORDER NUMBER", "BESTELLNUMMER"],
  Kopyalandı: ["Copied", "Kopiert"],
  "Kodu Kopyala": ["Copy Code", "Code kopieren"],
  "CANLI SİPARİŞ DURUMU": ["DEMO ORDER STATUS", "DEMO-BESTELLSTATUS"],
  Alındı: ["Received", "Eingegangen"],
  Tamamlandı: ["Completed", "Abgeschlossen"],
  Hazırlanıyor: ["Preparing", "In Vorbereitung"],
  Atölyede: ["At the Workshop", "In der Werkstatt"],
  Kuryede: ["With Courier", "Beim Zusteller"],
  Bekleniyor: ["Pending", "Ausstehend"],
  Teslimat: ["Delivery", "Lieferung"],
  "Tahmini Teslimat & Ödeme": [
    "Estimated Delivery & Payment",
    "Voraussichtliche Lieferung & Zahlung",
  ],
  "Yöntem:": ["Method:", "Zahlungsart:"],
  "Kredi Kartı (Simülasyon)": [
    "Credit Card (Simulation)",
    "Kreditkarte (Simulation)",
  ],
  "Kapıda Ödeme": ["Payment on Delivery", "Zahlung bei Lieferung"],
  "Ödeme Onaylandı · Demo Modu": [
    "Payment Simulated · Demo Mode",
    "Zahlung simuliert · Demo-Modus",
  ],
  "PAKET İÇERİĞİ (": ["PACKAGE CONTENTS (", "PAKETINHALT ("],
  "KALEM)": ["ITEMS)", "POSITIONEN)"],
  Kargo: ["Shipping", "Versand"],
  Ücretsiz: ["Free", "Kostenlos"],
  Yazdır: ["Print", "Drucken"],
  "Sipariş Takip Sorgulama": ["Order Tracking", "Bestellverfolgung"],
  "Sipariş numaranızı yazarak kargo ve atölye hazırlık sürecini anlık olarak sorgulayabilirsiniz.":
    [
      "Enter an order number to view the simulated order status.",
      "Geben Sie eine Bestellnummer ein, um den simulierten Bestellstatus zu sehen.",
    ],
  "Örn: TK-2026-8491": ["e.g. TK-2026-8491", "z. B. TK-2026-8491"],
  Sorgula: ["Track", "Suchen"],
  "Alışverişe Devam Et": ["Continue Shopping", "Weiter einkaufen"],
  "Sipariş #{id}: Hazırlık aşamasında. 48 saat içerisinde kuryeye teslim edilmesi planlanmaktadır.":
    [
      "Demo order #{id}: Preparing. Courier handover is simulated within 48 hours.",
      "Demo-Bestellung #{id}: In Vorbereitung. Die Übergabe an den Zusteller wird innerhalb von 48 Stunden simuliert.",
    ],
  "Demo Müşteri Hesabı": ["Demo Customer Account", "Demo-Kundenkonto"],
  "Cozi Home Üye Alanı": ["Cozi Home Account", "Cozi Home Kundenbereich"],
  "DEMO HESAP (KİMLİK DOĞRULAMA GEREKMEZ)": [
    "DEMO ACCOUNT (NO SIGN-IN REQUIRED)",
    "DEMO-KONTO (KEINE ANMELDUNG ERFORDERLICH)",
  ],
  "Sipariş Takibi": ["Order Tracking", "Bestellverfolgung"],
  "Siparişlerim (": ["My Orders (", "Meine Bestellungen ("],
  "Kayıtlı Adresler": ["Saved Addresses", "Gespeicherte Adressen"],
  "Kargo ve Paket Durumu Sorgula": [
    "Check Your Order Status",
    "Bestellstatus abfragen",
  ],
  "Sipariş numaranızı (örneğin:": [
    "Enter your order number (e.g.",
    "Geben Sie Ihre Bestellnummer ein (z. B.",
  ],
  ") girerek teslimat rotasını canlı takip edebilirsiniz.": [
    ") to view the simulated delivery status.",
    "), um den simulierten Lieferstatus zu sehen.",
  ],
  "Sorgu Sonucu": ["Tracking Result", "Suchergebnis"],
  "SON İŞLEM ÖRNEĞİ · TK-2026-8491": [
    "EXAMPLE ORDER · TK-2026-8491",
    "BEISPIELBESTELLUNG · TK-2026-8491",
  ],
  "Atölye Hazırlığı": ["Workshop Preparation", "Vorbereitung in der Werkstatt"],
  İşlemde: ["In Progress", "In Bearbeitung"],
  "Fişi Gör": ["View Receipt", "Beleg ansehen"],
  "Henüz bu oturumda verilmiş bir siparişiniz bulunmuyor.": [
    "You have no saved demo orders yet.",
    "Sie haben noch keine gespeicherten Demo-Bestellungen.",
  ],
  "Ev / Nişantaşı (Varsayılan)": [
    "Home / Nişantaşı (Example)",
    "Zuhause / Nişantaşı (Beispiel)",
  ],
  ÖNCELİKLİ: ["DEFAULT", "STANDARD"],
  "Atölye & Ofis / Karaköy": [
    "Workshop & Office / Karaköy",
    "Werkstatt & Büro / Karaköy",
  ],
  "Cozi Home Bağımsız Tasarım": [
    "Cozi Home Independent Design",
    "Cozi Home Unabhängiges Design",
  ],
  Kapat: ["Close", "Schließen"],
  'Sipariş #{id} bulundu: Durum "Atölyede Hazırlanıyor". Tahmini Teslimat: {delivery}. Alıcı: {name}.':
    [
      "Order #{id} found: Preparing at the workshop. Estimated delivery: {delivery}. Recipient: {name}.",
      "Bestellung #{id} gefunden: In Vorbereitung in der Werkstatt. Voraussichtliche Lieferung: {delivery}. Empfänger: {name}.",
    ],
  "Sipariş #{id}: Sistemde kayıtlı (Simülasyon). Paketleme tamamlandı, kurye dağıtımına aktarılıyor.":
    [
      "Demo example #{id}: Packaging complete; courier handover is being simulated.",
      "Demo-Beispiel #{id}: Verpackung abgeschlossen; die Übergabe an den Zusteller wird simuliert.",
    ],
  "Sofrada Bir Araya": ["Gather Around the Table", "Zusammen am Tisch"],
  "Editoryal Seçki": ["Editorial Selection", "Redaktionelle Auswahl"],
  "Kullanım Anı": ["In Everyday Use", "Im Alltag"],
  "EDİTORYAL SEÇKİ NO. 08": [
    "EDITORIAL SELECTION NO. 08",
    "REDAKTIONELLE AUSWAHL NR. 08",
  ],
  "Haftanın Hikayesi": ["Story of the Week", "Geschichte der Woche"],
  "Sade bir sofra, güzel bir buluşma.": [
    "A simple table, a lovely gathering.",
    "Ein schlichter Tisch, ein schönes Beisammensein.",
  ],
  "Doğal ketenin hafif dokusu, sevdiğin seramikler ve uzun sohbetler. Birkaç küçük dokunuşla her günün sofrasını özel hissettir.":
    [
      "Natural linen, your favourite ceramics and a long conversation. A few thoughtful touches make everyday gatherings feel special.",
      "Naturleinen, Lieblingskeramik und lange Gespräche. Kleine, liebevolle Akzente machen den Alltag besonders.",
    ],
  "Ürünü İncele": ["View Product", "Produkt ansehen"],
  "Cozi Home, evde iyi hissettiren küçük detayları bir araya getirir. Seramik kupalar, kokulu mumlar ve doğal dokulu tekstillerle sade, sıcak ve sana ait bir yaşam alanı.":
    [
      "Cozi Home brings together the little details that make home feel good. Ceramic mugs, scented candles and natural textures for a warm space that feels like you.",
      "Cozi Home vereint kleine Details zum Wohlfühlen. Keramikbecher, Duftkerzen und natürliche Textilien für ein warmes Zuhause mit Ihrer Persönlichkeit.",
    ],
  "EVİNİN EN GÜZEL HÂLİ": ["THE BEAUTY OF HOME", "ZU HAUSE WOHLFÜHLEN"],
  Seçkiler: ["Collections", "Kollektionen"],
  "Müşteri Deneyimi": ["Customer Service", "Kundenservice"],
  "Demo Hesabım": ["My Demo Account", "Mein Demo-Konto"],
  "Teslimat & Kargo (48 Saat)": [
    "Delivery & Shipping (48 Hours)",
    "Lieferung & Versand (48 Stunden)",
  ],
  "14 Gün Kolay İade": ["Easy 14-Day Returns", "Einfache Rückgabe in 14 Tagen"],
  "Bakım ve Garanti Rehberi": [
    "Care & Warranty Guide",
    "Pflege- & Garantieleitfaden",
  ],
  "Bülten & Yeni Gelenler": [
    "Newsletter & New Arrivals",
    "Newsletter & Neuheiten",
  ],
  "Yeni koleksiyonlar ve evine ilham verecek fikirler için.": [
    "New collections and ideas to inspire your home.",
    "Neue Kollektionen und Ideen für Ihr Zuhause.",
  ],
  "E-posta adresiniz...": ["Your email address...", "Ihre E-Mail-Adresse ..."],
  "Bültene abone ol": ["Subscribe to newsletter", "Newsletter abonnieren"],
  "Kaydınız alındı. İlginiz için teşekkür ederiz.": [
    "Demo subscription confirmed. No email is sent.",
    "Demo-Anmeldung bestätigt. Es wird keine E-Mail versendet.",
  ],
  "© 2026 Cozi Home STORE. TÜM HAKLARI SAKLIDIR.": [
    "© 2026 Cozi Home STORE. ALL RIGHTS RESERVED.",
    "© 2026 Cozi Home STORE. ALLE RECHTE VORBEHALTEN.",
  ],
  "EV & DEKORASYON · PROTOTİP MAĞAZA": [
    "HOME & DECOR · PROTOTYPE STORE",
    "WOHNEN & DEKORATION · PROTOTYP-SHOP",
  ],
  "Cozi Home Seçkisi": ["Cozi Home Collection", "Cozi Home Kollektion"],
  "Ürün Arama": ["Product Search", "Produktsuche"],
  "Ürün, kategori veya malzeme ara (örn: kupa, mum, keten)...": [
    "Search products, categories or materials (e.g. mug, candle, linen)...",
    "Produkte, Kategorien oder Materialien suchen (z. B. Becher, Kerze, Leinen)...",
  ],
  "Aramayı temizle": ["Clear search", "Suche löschen"],
  "ürün bulundu": ["products found", "Produkte gefunden"],
  "Tümünü Katalogda Gör": ["View All in Catalog", "Alle im Katalog ansehen"],
  '" için ürün bulunamadı': [
    '": no products found',
    "“: keine Produkte gefunden",
  ],
  "Farklı bir arama terimi deneyebilir veya kategorilere göz atabilirsiniz.": [
    "Try a different search term or browse the categories.",
    "Versuchen Sie einen anderen Suchbegriff oder sehen Sie sich die Kategorien an.",
  ],
  "Önerilen Aramalar": ["Suggested Searches", "Suchvorschläge"],
  "Omuz Çantası": ["Shoulder Bag", "Schultertasche"],
  "Kulak Üstü": ["Over-Ear", "Over-Ear"],
  "Güneş Gözlüğü": ["Sunglasses", "Sonnenbrille"],
  "Otomatik Saat": ["Automatic Watch", "Automatikuhr"],
  Mermer: ["Marble", "Marmor"],
  "Vapur Tote": ["Vapur Tote", "Vapur Tote"],
  "Bu renk için görsel henüz eklenmedi.": [
    "An image for this colour has not been added yet.",
    "Für diese Farbe wurde noch kein Bild hinzugefügt.",
  ],
};
