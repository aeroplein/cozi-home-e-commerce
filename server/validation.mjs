export class ApiError extends Error {
  constructor(status, code, message, fields, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.details = details;
  }
}
export const languages = ["tr", "en", "de"];
export const textFields = [
  "name",
  "shortDescription",
  "description",
  "dimensions",
  "material",
  "origin",
  "care",
  "badge",
];
export function fail(message, code = "VALIDATION_ERROR", status = 400) {
  throw new ApiError(status, code, message);
}
export function text(value, field, max = 1000, required = false) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    fail(`${field}: geçerli bir metin girin.`);
  return value.trim();
}
export function integer(value, field, min = 0, max = 100000000) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail(`${field}: ${min}–${max} arasında tam sayı girin.`);
  return value;
}
export function imageUrl(value = "", required = false) {
  const url = text(value, "Görsel", 2000, required);
  if (!url) return "";
  if (/^\/uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(url)) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password)
      return parsed.href;
  } catch {}
  fail("Görsel için yüklenmiş bir dosya veya HTTPS adresi kullanın.");
}
export function validateProduct(input, categoryIds) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    fail("Ürün bilgisi gerekli.");
  const slug = text(input.slug, "Ürün bağlantısı", 150, true);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    fail("Ürün bağlantısında küçük harf, rakam ve tire kullanın.");
  if (!categoryIds.includes(input.category))
    fail("Geçerli bir kategori seçin.");
  if (!["draft", "active", "archived"].includes(input.status))
    fail("Geçersiz yayın durumu.");
  const priceInKurus = integer(input.priceInKurus, "Fiyat", 1);
  const originalPriceInKurus =
    input.originalPriceInKurus == null
      ? null
      : integer(input.originalPriceInKurus, "Eski fiyat", priceInKurus);
  const texts = {};
  for (const language of languages) {
    texts[language] = {};
    for (const field of textFields)
      texts[language][field] = text(
        input.texts?.[language]?.[field] ?? "",
        `${language.toUpperCase()} ${field}`,
        field === "description" ? 10000 : 2000,
        language === "tr" && field === "name",
      );
    if (input.status === "active" && !texts[language].name)
      fail(`Yayınlamak için ${language.toUpperCase()} ürün adı gerekli.`);
  }
  const images = Object.fromEntries(
    ["primary", "secondary", "lifestyle"].map((role) => [
      role,
      imageUrl(
        input.images?.[role] ?? "",
        role === "primary" && input.status === "active",
      ),
    ]),
  );
  if (
    !Array.isArray(input.variants) ||
    input.variants.length < 1 ||
    input.variants.length > 50
  )
    fail("1–50 arasında varyant ekleyin.");
  const skus = new Set(),
    ids = new Set();
  const variants = input.variants.map((variant, index) => {
    if (!variant || typeof variant !== "object" || Array.isArray(variant))
      fail("Geçerli bir varyant girin.");
    const id = variant.id
      ? text(variant.id, "Varyant kimliği", 100, true)
      : null;
    if (id && ids.has(id)) fail("Aynı varyant iki kez gönderilemez.");
    if (id) ids.add(id);
    const sku = text(variant.sku, "SKU", 80, true).toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(sku) || skus.has(sku))
      fail("Her varyant için benzersiz bir SKU girin (harf, rakam, tire).");
    skus.add(sku);
    if (!/^#[a-f0-9]{6}$/i.test(variant.hex))
      fail("Geçerli bir renk kodu girin.");
    const names = Object.fromEntries(
      languages.map((language) => [
        language,
        text(
          variant.texts?.[language] ?? "",
          `${language.toUpperCase()} varyant adı`,
          150,
          language === "tr" || input.status === "active",
        ),
      ]),
    );
    return {
      id,
      sku,
      hex: variant.hex,
      stockQuantity: integer(variant.stockQuantity, "Stok", 0, 1000000),
      image: imageUrl(variant.image ?? ""),
      texts: names,
      sortOrder: index,
    };
  });
  return {
    slug,
    category: input.category,
    priceInKurus,
    originalPriceInKurus,
    status: input.status,
    isNew: input.isNew === true,
    isCurated: input.isCurated === true,
    texts,
    images,
    variants,
  };
}
export function validateCustomer(input) {
  if (!input || typeof input !== "object")
    fail("İletişim ve adres bilgileri gerekli.");
  const customer = {};
  for (const [key, max] of [
    ["fullName", 150],
    ["email", 254],
    ["phone", 30],
    ["address", 1000],
    ["city", 100],
    ["district", 100],
    ["postalCode", 5],
  ])
    customer[key] = text(input[key], key, max, true);
  if (
    customer.fullName.length < 3 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)
  )
    fail("Ad ve e-posta bilgilerini kontrol edin.");
  if (
    !/^(?:\+90|90|0)?[1-9]\d{9}$/.test(customer.phone.replace(/[\s()-]/g, ""))
  )
    fail("Geçerli bir Türkiye telefon numarası girin.");
  if (customer.address.length < 10 || !/^\d{5}$/.test(customer.postalCode))
    fail("Açık adres ve beş haneli posta kodunu kontrol edin.");
  if (!["card_demo", "cash_on_delivery"].includes(input.paymentMethod))
    fail("Geçersiz ödeme yöntemi.");
  customer.paymentMethod = input.paymentMethod;
  customer.orderNotes = text(input.orderNotes ?? "", "Sipariş notu", 1000);
  return customer;
}
