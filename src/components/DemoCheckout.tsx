import { useEffect, useRef, useState } from "react";
import { request, RequestError } from "../api.ts";
import { useI18n } from "../i18n/I18nProvider.tsx";
import { CheckoutView } from "./CheckoutView.tsx";
import type { ComponentProps } from "react";

type Payment = {
  id: string;
  amountInKurus: number;
  state: "pending" | "scored" | "failed";
  score: number | null;
  modelVersion: string | null;
};
type Config = { enabled: boolean; localCheckout: boolean };

export function DemoCheckout(props: ComponentProps<typeof CheckoutView>) {
  const { t, formatPrice, locale } = useI18n();
  const [config, setConfig] = useState<Config | null>(null);
  const [scenario, setScenario] = useState("routine");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const attempt = useRef<{ attempt: string; cartVersion: number; expectedAmount: number; scenario: string } | null>(null);
  const amount = props.cartTotals?.totalInKurus ?? 0;

  useEffect(() => {
    let active = true;
    request<Config>("/api/demo-payments/config")
      .then((value) => { if (active) setConfig(value); })
      .catch(() => { if (active) setError("Demo ödeme şu anda kullanılamıyor."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!payment || payment.state !== "pending") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const next = await request<Payment>(`/api/demo-payments/${payment.id}`);
        if (!active) return;
        setPayment(next);
        if (next.state !== "pending") return;
      } catch (error) {
        if (!active) return;
        if (error instanceof RequestError && error.status === 404) {
          setPayment({ ...payment, state: "failed" });
          return;
        }
      }
      timer = setTimeout(poll, 15_000);
    };
    timer = setTimeout(poll, 5_000);
    return () => { active = false; clearTimeout(timer); };
  }, [payment?.id, payment?.state]);

  async function submit() {
    if (inFlight.current || !props.cartVersion || !amount) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    attempt.current ??= { attempt: crypto.randomUUID(), cartVersion: props.cartVersion, expectedAmount: amount, scenario };
    try {
      setPayment(await request<Payment>("/api/demo-payments", {
        method: "POST", body: JSON.stringify(attempt.current),
      }));
    } catch (error) {
      if (error instanceof RequestError && error.status < 500) attempt.current = null;
      setError(error instanceof RequestError && error.code === "DEMO_CART_CHANGED"
        ? "Sepet değişti. Sepete dönüp tekrar deneyin."
        : "Demo ödeme şu anda kullanılamıyor.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (config?.localCheckout && !config.enabled) return <CheckoutView {...props} />;
  return (
    <section className="mx-auto max-w-xl px-5 py-12">
      <button type="button" onClick={props.onBackToCart} className="mb-6 underline">{t("Sepete Dön")}</button>
      <h1 className="mb-3 font-serif text-3xl">{t("Demo Ödeme")}</h1>
      <p className="mb-5">{t("Bu simülasyonda para çekilmez ve sipariş oluşturulmaz.")}</p>
      {error && <p role="alert" className="mb-4 text-[#762F40]">{t(error)}</p>}
      {!config && !error && <p role="status">{t("Demo hazırlanıyor…")}</p>}
      {config && !config.enabled && <p>{t("Demo ödeme şu anda kullanılamıyor.")}</p>}
      {config?.enabled && !payment && (
        <>
          <p className="mb-4 font-semibold">{formatPrice(amount)}</p>
          <label className="mb-4 block">
            {t("Demo senaryosu")}
            <select value={scenario} disabled={busy || Boolean(attempt.current)} onChange={(event) => setScenario(event.target.value)} className="mt-2 block w-full border p-2">
              <option value="routine">{t("Olağan işlem")}</option>
              <option value="unusual">{t("Olağandışı işlem")}</option>
            </select>
          </label>
          <button type="button" disabled={busy || !amount} onClick={() => void submit()} className="min-h-11 bg-[#762F40] px-4 text-white disabled:opacity-50">
            {t(busy ? "Demo hazırlanıyor…" : "Demo ödemeyi tamamla")}
          </button>
        </>
      )}
      {payment && (
        <div role="status" className="space-y-2 border p-4">
          <p className="font-semibold">{t("Demo ödeme tamamlandı")} · {formatPrice(payment.amountInKurus)}</p>
          {payment.state === "pending" && <p>{t("Analiz bekleniyor. Sonuç hazır olduğunda burada görünecek.")}</p>}
          {payment.state === "failed" && <p>{t("Analiz tamamlanamadı.")}</p>}
          {payment.state === "scored" && payment.score !== null && (
            <p>{t("Sentetik demo risk skoru")} · {new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(payment.score)}</p>
          )}
        </div>
      )}
    </section>
  );
}
