import { useEffect, useRef, useState } from "react";
import { ADMIN_SESSION_ENDED, request, RequestError } from "../api.ts";
import type { OrderConfirmationData } from "../types.ts";
import {
  blankProduct,
  blankVariant,
  languages,
  type AdminProduct,
  type AdminCategory,
  type EditLanguage,
  type ProductText,
} from "./types.ts";

type Admin = {
  id: string;
  email: string;
  role: "owner" | "catalog" | "fulfillment" | "viewer";
  mfaEnabled: number;
  mfaVerified: number;
};
const fieldClass =
  "w-full rounded-md border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#762F40] focus:ring-2 focus:ring-[#762F40]/15";
const buttonClass =
  "rounded-md bg-[#762F40] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5c2331] disabled:opacity-50 cursor-pointer";
const secondaryClass =
  "rounded-md border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium hover:bg-stone-50 disabled:opacity-50 cursor-pointer";
const statuses = { draft: "Taslak", active: "Yayında", archived: "Arşivde" };
const orderStatuses: Record<string, string> = {
  preparing: "Hazırlanıyor",
  shipped: "Kargoda",
  delivered: "Teslim edildi",
  cancelled: "İptal edildi",
};
const price = (value: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(
    value / 100,
  );
const message = (error: unknown) =>
  error instanceof Error ? error.message : "İşlem tamamlanamadı.";
// Replaces the browser's own required-field bubble with a message in the page's Alert.
// Returns null when every required input of the form is valid; otherwise focuses the first invalid one.
function requiredProblem(form: HTMLFormElement): string | null {
  const input = [
    ...form.querySelectorAll<HTMLInputElement>("input[required]"),
  ].find((field) => !field.checkValidity());
  if (!input) return null;
  input.focus();
  const label = (
    input.closest("label")?.querySelector("span")?.textContent ?? "Bu alan"
  )
    .replace(/\s*\*$/, "")
    .trim();
  if (input.validity.typeMismatch && input.type === "email")
    return "Geçerli bir e-posta adresi girin.";
  if (input.validity.tooShort)
    return `${label} en az ${input.minLength} karakter olmalı.`;
  if (input.validity.rangeUnderflow)
    return `${label} en az ${input.min} olmalı.`;
  if (input.validity.patternMismatch) return `${label} biçimi hatalı.`;
  if (input.validity.valueMissing && input.type === "email")
    return "E-posta adresinizi girin.";
  return `${label} alanını doldurun.`;
}

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium text-stone-700">{label}</span>
      {children}
      {hint && (
        <span className="block text-xs text-stone-500 leading-relaxed">
          {hint}
        </span>
      )}
    </label>
  );
}
function Alert({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      {children}
    </div>
  );
}

function ImageField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  async function upload(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.size > 5 * 1024 * 1024) {
      setError("Görsel en fazla 5 MB olabilir.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("PNG, JPEG veya WebP seçin.");
      return;
    }
    setBusy(true);
    try {
      const result = await request<{ url: string }>("/api/admin/uploads", {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      onChange(result.url);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  return (
    <div className="space-y-2">
      <Field
        label={label}
        hint="PNG / JPEG / WebP · En fazla 5 MB. Bir dosya yükleyebilir veya HTTPS görsel adresi girebilirsiniz."
      >
        <input
          className={fieldClass}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://… veya /uploads/…"
        />
      </Field>
      <div className="flex gap-3 items-center">
        <label
          className={`${secondaryClass} inline-flex items-center ${busy ? "opacity-50" : ""}`}
        >
          {busy ? "Yükleniyor…" : "Görsel Yükle"}
          <input
            ref={fileRef}
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(event) => {
              void upload(event.target.files?.[0]);
            }}
          />
        </label>
        {value && (
          <img
            src={value}
            alt={`${label} önizleme`}
            className="h-16 w-20 rounded border border-stone-200 object-cover"
          />
        )}
      </div>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

function Login({
  setupRequired,
  onAuthenticated,
}: {
  setupRequired: boolean;
  onAuthenticated: (admin: Admin) => void;
}) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [token, setToken] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = requiredProblem(event.currentTarget);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await request<{ admin: Admin }>(
        setupRequired ? "/api/admin/setup" : "/api/admin/login",
        {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            ...(setupRequired ? { token } : {}),
          }),
        },
      );
      setPassword("");
      setToken("");
      onAuthenticated(result.admin);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-[#F6F2EB] px-4 py-14 flex items-start justify-center">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-7 shadow-sm">
        <a href="/" className="text-xs text-stone-500 underline">
          ← Mağazaya dön
        </a>
        <p className="mt-6 text-xs font-semibold tracking-[0.2em] text-[#762F40]">
          Cozi Home / YÖNETİM
        </p>
        <h1 className="font-serif text-3xl mt-2">
          {setupRequired ? "İlk yönetici hesabı" : "Yönetici girişi"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          {setupRequired
            ? "Ürünlerinizi yönetmek için kendi hesabınızı oluşturun. Hazır kullanıcı adı veya parola bulunmaz."
            : "Ürünleri, stokları ve siparişleri yönetmek için giriş yapın."}
        </p>
        {setupRequired && (
          <p className="mt-4 rounded-md bg-stone-50 p-3 text-xs leading-relaxed text-stone-600">
            Kurulum anahtarı sunucudaki{" "}
            <code>storage/admin-setup-token.txt</code> dosyasındadır. Hesap
            oluşturulduktan sonra aynı anahtar tekrar kullanılamaz.
          </p>
        )}
        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {error && <Alert>{error}</Alert>}
          {setupRequired && (
            <Field label="Kurulum anahtarı">
              <input
                name="token"
                required
                className={fieldClass}
                type="password"
                autoComplete="off"
                value={token}
                onChange={(event) => setToken(event.target.value)}
              />
            </Field>
          )}
          <Field label="E-posta">
            <input
              name="email"
              required
              type="email"
              autoComplete="username"
              maxLength={254}
              className={fieldClass}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field
            label="Parola"
            hint={setupRequired ? "En az 12 karakter kullanın." : undefined}
          >
            <input
              name="password"
              required
              type="password"
              autoComplete={setupRequired ? "new-password" : "current-password"}
              minLength={setupRequired ? 12 : 1}
              maxLength={128}
              className={fieldClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <button className={`${buttonClass} w-full`} disabled={busy}>
            {busy
              ? "İşlem yapılıyor…"
              : setupRequired
                ? "Hesabı Oluştur"
                : "Giriş Yap"}
          </button>
        </form>
      </div>
    </main>
  );
}

function MfaChallenge({
  admin,
  onVerified,
  onLogout,
}: {
  admin: Admin;
  onVerified: (admin: Admin) => void;
  onLogout: () => void;
}) {
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function enroll() {
    setBusy(true);
    setError("");
    try {
      const result = await request<{ secret: string }>(
        "/api/admin/mfa/enroll",
        { method: "POST", body: "{}" },
      );
      setSecret(result.secret);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = requiredProblem(event.currentTarget);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await request<{ admin: Admin }>("/api/admin/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      setSecret("");
      setCode("");
      onVerified(result.admin);
    } catch (error) {
      setError(message(error));
      setCode("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-[#F6F2EB] p-5 sm:py-14">
      <div className="mx-auto max-w-md bg-white rounded-xl border p-7 space-y-5">
        <h1 className="text-2xl font-serif">İki aşamalı doğrulama</h1>
        <p className="text-sm text-stone-600">
          {admin.email} · Giriş işlemini 5 dakika içinde tamamlayın.
        </p>
        {error && <Alert>{error}</Alert>}
        {!admin.mfaEnabled && !secret && (
          <>
            <p className="text-sm">
              Yönetim panelini açmak için kimlik doğrulama uygulamanızı
              bağlayın.
            </p>
            <button
              className={buttonClass}
              disabled={busy}
              onClick={() => void enroll()}
            >
              Doğrulama uygulamasını bağla
            </button>
          </>
        )}
        {secret && (
          <div className="text-sm space-y-3">
            <p>
              Kimlik doğrulama uygulamanızda yeni hesap ekleyin. Aşağıdaki
              kurulum anahtarını girin; zamana dayalı, 6 haneli kod seçin.
            </p>
            <code className="block break-all rounded bg-stone-100 p-3 select-all">
              {secret}
            </code>
            <p>
              Bu anahtarı paylaşmayın. Hesabı ekledikten sonra uygulamadaki kodu
              girin.
            </p>
          </div>
        )}
        {(!!admin.mfaEnabled || secret) && (
          <form onSubmit={verify} noValidate className="space-y-4">
            <Field label="6 haneli doğrulama kodu">
              <input
                autoFocus
                required
                className={fieldClass}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
              />
            </Field>
            <button className={buttonClass} disabled={busy}>
              Doğrula ve giriş yap
            </button>
          </form>
        )}
        <button
          className="block text-sm underline"
          disabled={busy}
          onClick={onLogout}
        >
          Çıkış yap ve yeniden başla
        </button>
      </div>
    </main>
  );
}

function ProductEditor({
  initial,
  categories,
  onSaved,
  onCancel,
}: {
  initial: AdminProduct;
  categories: AdminCategory[];
  onSaved: (product: AdminProduct) => void;
  onCancel: () => void;
}) {
  const [product, setProduct] = useState<AdminProduct>(() =>
    structuredClone(initial),
  );
  const [language, setLanguage] = useState<EditLanguage>("tr"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(false);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function update(patch: Partial<AdminProduct>) {
    setDirty(true);
    setProduct((current) => ({ ...current, ...patch }));
  }
  function updateText(key: keyof ProductText, value: string) {
    update({
      texts: {
        ...product.texts,
        [language]: { ...product.texts[language], [key]: value },
      },
    });
  }
  function updateVariant(
    index: number,
    patch: Partial<AdminProduct["variants"][number]>,
  ) {
    update({
      variants: product.variants.map((variant, i) =>
        i === index ? { ...variant, ...patch } : variant,
      ),
    });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = requiredProblem(event.currentTarget);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await request<AdminProduct>(
        product.id
          ? `/api/admin/products/${encodeURIComponent(product.id)}`
          : "/api/admin/products",
        { method: product.id ? "PUT" : "POST", body: JSON.stringify(product) },
      );
      setDirty(false);
      onSaved(saved);
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  function cancel() {
    if (
      !dirty ||
      window.confirm("Kaydedilmemiş değişikliklerden vazgeçilsin mi?")
    )
      onCancel();
  }
  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={cancel}
            className="text-xs underline text-stone-500"
          >
            ← Ürün listesi
          </button>
          <h1 className="mt-2 text-3xl font-serif">
            {product.id ? "Ürünü düzenle" : "Yeni ürün"}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Önce bilgileri girin, ardından taslak kaydedin veya yayınlayın.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={cancel}
            disabled={busy}
            className={secondaryClass}
          >
            Vazgeç
          </button>
          <button disabled={busy} className={buttonClass}>
            {busy ? "Kaydediliyor…" : "Ürünü Kaydet"}
          </button>
        </div>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <div className="space-y-6">
          <section className="admin-panel">
            <h2 className="text-lg font-semibold">Ürün bilgileri</h2>
            <p className="mt-1 text-sm text-stone-500">
              Aynı ürünün üç dildeki içeriğini bu sekmelerden girin. Boş
              açıklamalar mağazada Türkçe içeriğe döner.
            </p>
            <div
              className="mt-5 flex gap-2"
              role="tablist"
              aria-label="Ürün metni dili"
            >
              {languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="tab"
                  aria-selected={lang === language}
                  onClick={() => setLanguage(lang)}
                  className={`rounded-md px-4 py-2 text-sm font-semibold ${lang === language ? "bg-[#302722] text-white" : "bg-stone-100 text-stone-600"}`}
                >
                  {lang.toUpperCase()}{" "}
                  {lang === "tr"
                    ? "Türkçe"
                    : lang === "en"
                      ? "English"
                      : "Deutsch"}
                </button>
              ))}
            </div>
            <div className="mt-5 space-y-4">
              <Field label={`Ürün adı (${language.toUpperCase()}) *`}>
                <input
                  className={fieldClass}
                  maxLength={2000}
                  value={product.texts[language].name}
                  onChange={(event) => updateText("name", event.target.value)}
                />
              </Field>
              <Field label="Kısa açıklama">
                <textarea
                  className={fieldClass}
                  rows={2}
                  maxLength={2000}
                  value={product.texts[language].shortDescription}
                  onChange={(event) =>
                    updateText("shortDescription", event.target.value)
                  }
                />
              </Field>
              <Field label="Ürün açıklaması">
                <textarea
                  className={fieldClass}
                  rows={5}
                  maxLength={10000}
                  value={product.texts[language].description}
                  onChange={(event) =>
                    updateText("description", event.target.value)
                  }
                />
              </Field>
              <div className="grid sm:grid-cols-2 gap-4">
                {(
                  [
                    ["dimensions", "Ölçüler"],
                    ["material", "Malzeme"],
                    ["origin", "Menşei"],
                    ["care", "Bakım bilgisi"],
                    ["badge", "Ürün etiketi"],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label}>
                    <input
                      className={fieldClass}
                      value={product.texts[language][key]}
                      onChange={(event) => updateText(key, event.target.value)}
                    />
                  </Field>
                ))}
              </div>
            </div>
          </section>
          <section className="admin-panel">
            <h2 className="text-lg font-semibold">Ürün görselleri</h2>
            <p className="mt-1 mb-5 text-sm text-stone-500">
              Dosya yüklenince adresi otomatik kaydedilir. Yayına almak için
              kapak görseli gereklidir.
            </p>
            <div className="space-y-6">
              {(
                [
                  ["primary", "Kapak görseli"],
                  ["secondary", "İkinci görsel"],
                  ["lifestyle", "Kullanım görseli"],
                ] as const
              ).map(([role, label]) => (
                <ImageField
                  key={role}
                  label={label}
                  value={product.images[role] || ""}
                  onChange={(value) =>
                    update({ images: { ...product.images, [role]: value } })
                  }
                />
              ))}
            </div>
          </section>
          <section className="admin-panel">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Varyantlar ve stok</h2>
                <p className="mt-1 text-sm text-stone-500">
                  Her satır ayrı SKU ve stokla takip edilir. Stok sıfırsa satın
                  alınamaz.
                </p>
              </div>
              <button
                type="button"
                className={secondaryClass}
                onClick={() =>
                  update({ variants: [...product.variants, blankVariant()] })
                }
              >
                + Varyant
              </button>
            </div>
            <div className="mt-5 space-y-5">
              {product.variants.map((variant, index) => (
                <div
                  key={variant.id || index}
                  className="rounded-lg border border-stone-200 p-4 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm">
                      Varyant {index + 1}
                    </h3>
                    <button
                      disabled={product.variants.length === 1}
                      type="button"
                      className="text-xs text-red-700 underline disabled:opacity-40"
                      onClick={() =>
                        update({
                          variants: product.variants.filter(
                            (_, i) => i !== index,
                          ),
                        })
                      }
                    >
                      Varyantı kaldır
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="SKU *">
                      <input
                        className={fieldClass}
                        value={variant.sku}
                        maxLength={80}
                        onChange={(event) =>
                          updateVariant(index, {
                            sku: event.target.value.toUpperCase(),
                          })
                        }
                        placeholder="CZ-KUPA-KREM"
                      />
                    </Field>
                    <Field label="Stok adedi *">
                      <input
                        className={fieldClass}
                        type="number"
                        min={0}
                        max={1000000}
                        step={1}
                        value={variant.stockQuantity}
                        onChange={(event) =>
                          updateVariant(index, {
                            stockQuantity: Number(event.target.value),
                          })
                        }
                      />
                    </Field>
                    <Field label="Renk">
                      <input
                        className="h-10 w-full rounded border border-stone-300 p-1"
                        type="color"
                        value={variant.hex}
                        onChange={(event) =>
                          updateVariant(index, { hex: event.target.value })
                        }
                      />
                    </Field>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    {languages.map((lang) => (
                      <Field
                        key={lang}
                        label={`Varyant adı (${lang.toUpperCase()})`}
                      >
                        <input
                          className={fieldClass}
                          value={variant.texts[lang]}
                          maxLength={150}
                          onChange={(event) =>
                            updateVariant(index, {
                              texts: {
                                ...variant.texts,
                                [lang]: event.target.value,
                              },
                            })
                          }
                          placeholder={
                            lang === "tr"
                              ? "Bordo"
                              : lang === "en"
                                ? "Burgundy"
                                : "Burgunderrot"
                          }
                        />
                      </Field>
                    ))}
                  </div>
                  <ImageField
                    label="Bu rengin kendi ürün görseli"
                    value={variant.image}
                    onChange={(image) => updateVariant(index, { image })}
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
        <aside className="space-y-6 xl:sticky xl:top-6">
          <section className="admin-panel space-y-4">
            <h2 className="text-lg font-semibold">Yayınlama</h2>
            <Field label="Durum">
              <select
                className={fieldClass}
                value={product.status}
                onChange={(event) =>
                  update({
                    status: event.target.value as AdminProduct["status"],
                  })
                }
              >
                {Object.entries(statuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <p className="text-xs text-stone-500 leading-relaxed">
              Taslak ve arşiv ürünleri müşterilere gösterilmez. Yayın için üç
              dilde ürün/varyant adı ve kapak görseli gerekir. Renkler aynı ürün
              modelini göstermelidir; fotoğrafı olmayan renkte başka bir görsel
              kullanılmaz.
            </p>
            <Field label="Kategori *">
              <select
                className={fieldClass}
                value={product.category}
                onChange={(event) => update({ category: event.target.value })}
              >
                <option value="">Kategori seçin</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.texts.tr.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Ürün bağlantısı *"
              hint="Küçük harf, rakam ve tire. Örnek: seramik-kupa"
            >
              <input
                className={fieldClass}
                value={product.slug}
                onChange={(event) => update({ slug: event.target.value })}
                placeholder="seramik-kupa"
              />
            </Field>
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={product.isNew}
                onChange={(event) => update({ isNew: event.target.checked })}
              />
              Yeni gelenlerde göster
            </label>
            <label className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={product.isCurated}
                onChange={(event) =>
                  update({ isCurated: event.target.checked })
                }
              />
              Öne çıkan rozetini göster
            </label>
          </section>
          <section className="admin-panel space-y-4">
            <h2 className="text-lg font-semibold">Fiyatlandırma</h2>
            <Field label="Satış fiyatı (TL) *">
              <input
                required
                className={fieldClass}
                type="number"
                min="0.01"
                step="0.01"
                value={product.priceInKurus ? product.priceInKurus / 100 : ""}
                onChange={(event) =>
                  update({
                    priceInKurus: Math.round(Number(event.target.value) * 100),
                  })
                }
              />
            </Field>
            <Field
              label="İndirim öncesi fiyat (TL)"
              hint="İsteğe bağlı; satış fiyatından düşük olamaz."
            >
              <input
                className={fieldClass}
                type="number"
                min="0.01"
                step="0.01"
                value={
                  product.originalPriceInKurus
                    ? product.originalPriceInKurus / 100
                    : ""
                }
                onChange={(event) =>
                  update({
                    originalPriceInKurus: event.target.value
                      ? Math.round(Number(event.target.value) * 100)
                      : null,
                  })
                }
              />
            </Field>
            <p className="text-xs text-stone-500">
              Tutarlar veritabanında tam sayı kuruş olarak tutulur.
            </p>
          </section>
          <button disabled={busy} className={`${buttonClass} w-full`}>
            {busy ? "Kaydediliyor…" : "Ürünü Kaydet"}
          </button>
        </aside>
      </div>
    </form>
  );
}

function CategoryForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial?: AdminCategory;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<AdminCategory>(
    initial
      ? structuredClone(initial)
      : {
          id: "",
          image: "",
          texts: {
            tr: { name: "", description: "" },
            en: { name: "", description: "" },
            de: { name: "", description: "" },
          },
        },
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = requiredProblem(event.currentTarget);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await request(
        initial
          ? `/api/admin/categories/${encodeURIComponent(initial.id)}`
          : "/api/admin/categories",
        { method: initial ? "PUT" : "POST", body: JSON.stringify(category) },
      );
      setCategory({
        id: "",
        image: "",
        texts: {
          tr: { name: "", description: "" },
          en: { name: "", description: "" },
          de: { name: "", description: "" },
        },
      });
      onSaved();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="admin-panel mt-5 space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-serif">
          {initial ? "Kategoriyi düzenle" : "Yeni kategori"}
        </h2>
        {initial && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm underline"
          >
            Vazgeç
          </button>
        )}
      </div>
      {error && <Alert>{error}</Alert>}
      <Field label="Kategori bağlantısı">
        <input
          required
          disabled={!!initial}
          className={fieldClass}
          value={category.id}
          placeholder="ev-yasam"
          onChange={(event) =>
            setCategory({ ...category, id: event.target.value })
          }
        />
      </Field>
      <div className="grid sm:grid-cols-3 gap-4">
        {languages.map((lang) => (
          <div key={lang} className="space-y-3">
            <Field label={`Kategori adı (${lang.toUpperCase()})`}>
              <input
                required
                className={fieldClass}
                value={category.texts[lang].name}
                onChange={(event) =>
                  setCategory({
                    ...category,
                    texts: {
                      ...category.texts,
                      [lang]: {
                        ...category.texts[lang],
                        name: event.target.value,
                      },
                    },
                  })
                }
              />
            </Field>
            <Field label={`Açıklama (${lang.toUpperCase()})`}>
              <textarea
                className={fieldClass}
                rows={2}
                value={category.texts[lang].description}
                onChange={(event) =>
                  setCategory({
                    ...category,
                    texts: {
                      ...category.texts,
                      [lang]: {
                        ...category.texts[lang],
                        description: event.target.value,
                      },
                    },
                  })
                }
              />
            </Field>
          </div>
        ))}
      </div>
      <ImageField
        label="Kategori görseli"
        value={category.image}
        onChange={(image) => setCategory({ ...category, image })}
      />
      <button className={buttonClass} disabled={busy}>
        {busy ? "Kaydediliyor…" : "Kategoriyi Kaydet"}
      </button>
    </form>
  );
}

export function AdminApp() {
  const [admin, setAdmin] = useState<Admin | null>(null),
    [setupRequired, setSetupRequired] = useState(false),
    [checking, setChecking] = useState(true);
  const [products, setProducts] = useState<AdminProduct[]>([]),
    [categories, setCategories] = useState<AdminCategory[]>([]),
    [orders, setOrders] = useState<OrderConfirmationData[]>([]);
  const [tab, setTab] = useState<"products" | "orders" | "categories">(
      "products",
    ),
    [editor, setEditor] = useState<AdminProduct | null>(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [categoryEditor, setCategoryEditor] = useState<
    AdminCategory | undefined
  >();
  useEffect(() => {
    document.title = "Cozi Home — Mağaza Yönetimi";
    request<{ admin: Admin | null; setupRequired: boolean }>(
      "/api/admin/session",
    )
      .then((result) => {
        setAdmin(result.admin);
        setSetupRequired(result.setupRequired);
      })
      .catch((error) => setError(message(error)))
      .finally(() => setChecking(false));
  }, []);
  async function load() {
    setBusy(true);
    setError("");
    try {
      const [catalog, result] = await Promise.all([
        admin?.role === "owner" || admin?.role === "catalog"
          ? request<{ products: AdminProduct[]; categories: AdminCategory[] }>(
              "/api/admin/products",
            )
          : Promise.resolve({ products: [], categories: [] }),
        admin?.role === "owner" || admin?.role === "fulfillment"
          ? request<{ orders: OrderConfirmationData[] }>("/api/admin/orders")
          : Promise.resolve({ orders: [] }),
      ]);
      setProducts(catalog.products);
      setCategories(catalog.categories);
      setOrders(result.orders);
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) setAdmin(null);
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  // Any admin request that reports an ended session returns the screen to the login form.
  // Only admin is cleared here; unsaved editor state stays in memory for the next login.
  useEffect(() => {
    const onSessionEnded = () => setAdmin(null);
    window.addEventListener(ADMIN_SESSION_ENDED, onSessionEnded);
    return () => window.removeEventListener(ADMIN_SESSION_ENDED, onSessionEnded);
  }, []);
  useEffect(() => {
    if (admin?.mfaVerified) {
      setTab(admin.role === "fulfillment" ? "orders" : "products");
      void load();
    }
  }, [admin]);
  async function logout() {
    try {
      await request("/api/admin/logout", { method: "POST", body: "{}" });
    } catch (error) {
      // A 401 means the session has already expired, so treat it as logged out.
      if (!(error instanceof RequestError && error.status === 401)) {
        setError(message(error));
        return;
      }
    }
    setAdmin(null);
    setEditor(null);
    setOrders([]);
    setProducts([]);
  }
  async function status(order: OrderConfirmationData, next: string) {
    setBusy(true);
    setError("");
    try {
      await request(
        `/api/admin/orders/${encodeURIComponent(order.orderId)}/status`,
        { method: "PATCH", body: JSON.stringify({ status: next }) },
      );
      setNotice(
        next === "cancelled"
          ? "Sipariş iptal edildi; stok geri eklendi."
          : "Sipariş durumu güncellendi.",
      );
      await load();
    } catch (error) {
      setError(message(error));
    } finally {
      setBusy(false);
    }
  }
  if (checking)
    return (
      <main
        className="min-h-screen bg-[#F6F2EB] p-12 text-center"
        role="status"
      >
        Yönetim yükleniyor…
      </main>
    );
  if (!admin)
    return (
      <>
        {error && (
          <div className="p-4">
            <Alert>{error}</Alert>
          </div>
        )}
        <Login
          setupRequired={setupRequired}
          onAuthenticated={(value) => {
            setError("");
            setAdmin(value);
            setSetupRequired(false);
          }}
        />
      </>
    );
  if (!admin.mfaVerified)
    return (
      <MfaChallenge
        admin={admin}
        onVerified={setAdmin}
        onLogout={() => void logout()}
      />
    );
  const canCatalog = admin.role === "owner" || admin.role === "catalog";
  const visible = products.filter(
    (product) =>
      (filter === "all" || product.status === filter) &&
      `${product.texts.tr.name} ${product.slug} ${product.variants.map((variant) => variant.sku).join(" ")}`
        .toLocaleLowerCase("tr-TR")
        .includes(search.toLocaleLowerCase("tr-TR")),
  );
  return (
    <div className="min-h-screen bg-[#F7F5F1] text-stone-800">
      <header className="border-b border-stone-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 flex flex-wrap gap-4 items-center justify-between">
          <a href="/admin" className="font-bold tracking-[0.2em]">
            Cozi Home{" "}
            <span className="ml-2 text-xs tracking-normal text-[#762F40]">
              Mağaza Yönetimi
            </span>
          </a>
          <div className="flex items-center flex-wrap gap-4 text-xs text-stone-500">
            <span>
              {admin.email} · {admin.role}
            </span>
            <a href="/" className="underline" target="_blank" rel="noreferrer">
              Mağazayı aç ↗
            </a>
            <button
              onClick={() => {
                void logout();
              }}
              className="underline"
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {notice && (
          <div
            role="status"
            className="rounded-md bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex justify-between"
          >
            {notice}
            <button onClick={() => setNotice("")} aria-label="Bildirimi kapat">
              ×
            </button>
          </div>
        )}
        {error && <Alert>{error}</Alert>}
        {editor ? (
          <ProductEditor
            key={editor.id || "new"}
            initial={editor}
            categories={categories}
            onCancel={() => setEditor(null)}
            onSaved={() => {
              setEditor(null);
              setNotice(
                "Ürün veritabanına kaydedildi. Yayındaki ürün mağazada görünür.",
              );
              void load();
            }}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                ["Ürün", products.length],
                [
                  "Yayında",
                  products.filter((product) => product.status === "active")
                    .length,
                ],
                [
                  "Toplam stok",
                  products.reduce(
                    (sum, product) =>
                      sum +
                      product.variants.reduce(
                        (count, v) => count + v.stockQuantity,
                        0,
                      ),
                    0,
                  ),
                ],
                ["Sipariş", orders.length],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-stone-200 bg-white p-5"
                >
                  <p className="text-xs text-stone-500">{label}</p>
                  <p className="mt-2 text-3xl font-serif">{value}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
              <nav className="flex gap-2">
                {(
                  [
                    ["products", "Ürünler"],
                    ["orders", "Siparişler"],
                    ["categories", "Kategoriler"],
                  ] as const
                )
                  .filter(([value]) =>
                    value === "orders"
                      ? admin.role === "owner" || admin.role === "fulfillment"
                      : canCatalog,
                  )
                  .map(([value, label]) => (
                    <button
                      key={value}
                      onClick={() => {
                        setTab(value);
                        setNotice("");
                      }}
                      className={`rounded-md px-4 py-2 text-sm ${tab === value ? "bg-[#302722] text-white" : "text-stone-600 hover:bg-stone-100"}`}
                    >
                      {label}
                    </button>
                  ))}
              </nav>
              <button
                disabled={busy}
                className={secondaryClass}
                onClick={() => {
                  void load();
                }}
              >
                {busy ? "Yükleniyor…" : "Listeyi Yenile"}
              </button>
            </div>
            {admin.role === "viewer" && (
              <p role="status">Bu hesap için yönetim yetkisi verilmemiş.</p>
            )}
            {tab === "products" && canCatalog && (
              <section className="space-y-5">
                <div className="flex flex-wrap gap-4 justify-between items-end">
                  <div>
                    <h1 className="font-serif text-3xl">Ürünler</h1>
                    <p className="mt-1 text-sm text-stone-500">
                      Katalog bilgileri, yayın durumu, fiyat ve varyant
                      stokları.
                    </p>
                  </div>
                  <button
                    className={buttonClass}
                    onClick={() => setEditor(blankProduct(categories[0]?.id))}
                  >
                    + Yeni Ürün
                  </button>
                </div>
                <div className="flex flex-wrap gap-3">
                  <input
                    aria-label="Ürün veya SKU ara"
                    className={`${fieldClass} max-w-sm`}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Ürün adı veya SKU ara…"
                  />
                  <select
                    aria-label="Yayın durumuna göre filtrele"
                    className={`${fieldClass} max-w-[180px]`}
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                  >
                    <option value="all">Tüm durumlar</option>
                    {Object.entries(statuses).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="overflow-auto rounded-lg border border-stone-200 bg-white">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-stone-50 text-xs text-stone-500">
                      <tr>
                        {[
                          "Ürün",
                          "Durum",
                          "Fiyat",
                          "Varyant / Stok",
                          "İşlem",
                        ].map((title) => (
                          <th
                            key={title}
                            className="p-4 font-medium whitespace-nowrap"
                          >
                            {title}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {visible.map((product) => (
                        <tr key={product.id}>
                          <td className="p-4">
                            <div className="flex items-center gap-3 min-w-[240px]">
                              {product.images.primary && (
                                <img
                                  src={product.images.primary}
                                  alt=""
                                  className="h-12 w-14 rounded object-cover bg-stone-100"
                                />
                              )}
                              <div>
                                <button
                                  className="font-medium text-left hover:underline"
                                  onClick={() => setEditor(product)}
                                >
                                  {product.texts.tr.name || "Adsız ürün"}
                                </button>
                                <p className="mt-1 text-xs text-stone-400">
                                  {product.slug}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <span
                              className={`rounded-full px-2.5 py-1 text-xs whitespace-nowrap ${product.status === "active" ? "bg-emerald-50 text-emerald-700" : product.status === "draft" ? "bg-amber-50 text-amber-800" : "bg-stone-100 text-stone-500"}`}
                            >
                              {statuses[product.status]}
                            </span>
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            {price(product.priceInKurus)}
                          </td>
                          <td className="p-4">
                            <p>{product.variants.length} varyant</p>
                            <p className="text-xs text-stone-500 mt-1">
                              {product.variants.reduce(
                                (sum, v) => sum + v.stockQuantity,
                                0,
                              )}{" "}
                              adet
                            </p>
                          </td>
                          <td className="p-4">
                            <button
                              className="text-[#762F40] font-semibold underline"
                              onClick={() => setEditor(product)}
                            >
                              Düzenle
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!visible.length && (
                    <p className="p-10 text-center text-sm text-stone-500">
                      Henüz eşleşen ürün yok. Yeni ürün ekleyebilirsiniz.
                    </p>
                  )}
                </div>
              </section>
            )}
            {tab === "categories" && canCatalog && (
              <section>
                <h1 className="font-serif text-3xl">Kategoriler</h1>
                <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categories.map((category) => (
                    <div key={category.id} className="admin-panel">
                      <h2 className="font-semibold">
                        {category.texts.tr.name}
                      </h2>
                      <p className="mt-1 text-xs text-stone-500">
                        {category.id}
                      </p>
                      <p className="mt-3 text-sm text-stone-600">
                        EN: {category.texts.en.name}
                        <br />
                        DE: {category.texts.de.name}
                      </p>
                      <button
                        className="text-sm mt-3 underline text-[#762F40]"
                        onClick={() => setCategoryEditor(category)}
                      >
                        Düzenle
                      </button>
                    </div>
                  ))}
                </div>
                <CategoryForm
                  key={categoryEditor?.id || "new"}
                  initial={categoryEditor}
                  onCancel={() => setCategoryEditor(undefined)}
                  onSaved={() => {
                    setCategoryEditor(undefined);
                    setNotice("Kategori kaydedildi.");
                    void load();
                  }}
                />
              </section>
            )}
            {tab === "orders" && (
              <section className="space-y-5">
                <div>
                  <h1 className="font-serif text-3xl">Siparişler</h1>
                  <p className="mt-1 text-sm text-stone-500">
                    Veritabanında saklanan son 200 sipariş. Ödemeler
                    simülasyondur.
                  </p>
                </div>
                {orders.map((order) => (
                  <article
                    key={order.orderId}
                    className="admin-panel space-y-4"
                  >
                    <div className="flex flex-wrap gap-4 justify-between">
                      <div>
                        <p className="font-mono text-xs text-stone-500">
                          {order.orderId}
                        </p>
                        <h2 className="font-semibold mt-1">
                          {order.customer.fullName}
                        </h2>
                        <p className="text-xs text-stone-500 mt-1">
                          {new Date(order.date).toLocaleString("tr-TR")}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold">
                          {price(order.totalInKurus)}
                        </p>
                        <p className="text-xs text-stone-500 mt-1">
                          {orderStatuses[order.status || "preparing"]} ·{" "}
                          {order.customer.paymentMethod === "card_demo"
                            ? "Kart simülasyonu"
                            : "Kapıda ödeme"}
                        </p>
                      </div>
                    </div>
                    <div className="divide-y divide-stone-100">
                      {order.items.map((item) => (
                        <p key={item.variantId} className="py-2 text-sm">
                          {order.translations?.[item.product.name]?.tr ||
                            item.product.name}{" "}
                          ·{" "}
                          {order.translations?.[item.selectedColor]?.tr ||
                            item.selectedColor}{" "}
                          · {item.quantity} adet
                        </p>
                      ))}
                    </div>
                    <details className="text-sm">
                      <summary className="cursor-pointer text-stone-500">
                        İletişim ve teslimat bilgileri
                      </summary>
                      <p className="mt-3">
                        {order.customer.email} · {order.customer.phone}
                        <br />
                        {order.customer.address}
                        <br />
                        {order.customer.district} / {order.customer.city} ·{" "}
                        {order.customer.postalCode}
                      </p>
                    </details>
                    <div className="flex flex-wrap gap-2">
                      {order.status === "preparing" && (
                        <>
                          <button
                            disabled={busy}
                            className={secondaryClass}
                            onClick={() => {
                              void status(order, "shipped");
                            }}
                          >
                            Kargoya Verildi
                          </button>
                          <button
                            disabled={busy || admin.role !== "owner"}
                            className="text-sm text-red-700 underline px-3 disabled:opacity-50"
                            onClick={() => {
                              if (
                                window.confirm(
                                  "Sipariş iptal edilip stok geri eklensin mi?",
                                )
                              )
                                void status(order, "cancelled");
                            }}
                          >
                            Siparişi İptal Et
                          </button>
                        </>
                      )}
                      {order.status === "shipped" && (
                        <button
                          disabled={busy}
                          className={secondaryClass}
                          onClick={() => {
                            void status(order, "delivered");
                          }}
                        >
                          Teslim Edildi
                        </button>
                      )}
                    </div>
                  </article>
                ))}
                {!orders.length && (
                  <p className="admin-panel text-center text-stone-500">
                    Henüz sipariş yok. Mağazadan bir demo sipariş oluşturun.
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
