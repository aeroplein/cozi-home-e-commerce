import { messages } from "./messages.ts";

export const LANGUAGES = ["tr", "en", "de"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LOCALES: Record<Language, string> = {
  tr: "tr-TR",
  en: "en-GB",
  de: "de-DE",
};
export const LANGUAGE_STORAGE_KEY = "ticket_language_v1";
export const translations = messages;

// Keep prototype claims consistent in all three languages without changing lookup keys.
const turkishDemoCopy: Record<string, string> = {
  "Bu mağaza, portfolyo çalışması ve sahtecilik (fraud detection) prototipi için tasarlanmıştır. Gerçek banka veya kredi kartı bilginiz talep edilmez.":
    "Bu mağaza bir e-ticaret portfolyo prototipidir. Gerçek banka veya kredi kartı bilginiz talep edilmez.",
  "Paket teslimatında kuryeye nakit veya temassız kredi kartı ile güvenle ödeyebilirsiniz.":
    "Bu demoda kapıda nakit veya kartla ödeme seçeneği simüle edilir.",
  "Siparişi onaylayarak Mesafeli Satış Sözleşmesi'ni kabul etmiş olursunuz.":
    "Bu bir demo siparişidir. Gerçek satış sözleşmesi veya ödeme oluşturulmaz.",
  "Siparişiniz Başarıyla Alındı": "Demo Siparişiniz Başarıyla Alındı",
  "Sipariş onayınız ve detaylar": "Demo sipariş bilgileri",
  "adresine iletildi.": "için aşağıda gösterilir. E-posta gönderilmez.",
  "Cozi Home SİPARİŞ BİLGİLERİ": "Cozi Home SİPARİŞ FİŞİ",
  "CANLI SİPARİŞ DURUMU": "DEMO SİPARİŞ DURUMU",
  "Ödeme Onaylandı · Demo Modu": "Ödeme Simülasyonu · Demo Modu",
  "Sipariş numaranızı yazarak kargo ve atölye hazırlık sürecini anlık olarak sorgulayabilirsiniz.":
    "Sipariş numaranızı yazarak simüle edilen sipariş durumunu görebilirsiniz.",
  ") girerek teslimat rotasını canlı takip edebilirsiniz.":
    ") girerek simüle edilen teslimat durumunu görebilirsiniz.",
  "Sipariş #{id}: Sistemde kayıtlı (Simülasyon). Paketleme tamamlandı, kurye dağıtımına aktarılıyor.":
    "Demo örneği #{id}: Paketleme tamamlandı; kuryeye aktarım simüle ediliyor.",
  "Ev / Nişantaşı (Varsayılan)": "Ev / Nişantaşı (Örnek)",
  "Kaydınız alındı. İlginiz için teşekkür ederiz.":
    "Demo abonelik onaylandı. E-posta gönderilmez.",
  "Cozi Home SİPARİŞ ÖZETİ": "Cozi Home SİPARİŞ ÖZETİ",
};

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language);
}

export function translate(
  language: Language,
  source: string | undefined,
  values: Record<string, string | number> = {},
): string {
  if (!source) return "";
  const result =
    language === "tr"
      ? (turkishDemoCopy[source] ?? source)
      : (translations[source]?.[language === "en" ? 0 : 1] ?? source);
  return result.replace(/\{(\w+)\}/g, (placeholder, key) =>
    String(values[key] ?? placeholder),
  );
}

export function formatPrice(
  language: Language,
  kurus: number,
  showDecimals = false,
): string {
  return new Intl.NumberFormat(LOCALES[language], {
    style: "currency",
    currency: "TRY",
    minimumFractionDigits: showDecimals || kurus % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(kurus / 100);
}

export function formatOrderDate(
  language: Language,
  value: string,
  delivery = false,
): string {
  // Preserve old localStorage orders whose dates were saved as Turkish display text.
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(
    LOCALES[language],
    delivery
      ? { day: "numeric", month: "long", weekday: "long" }
      : {
          day: "numeric",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        },
  ).format(date);
}

export function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/ß/g, "ss")
    .trim();
}
