import { useEffect, useRef, useState } from "react";
import { request, RequestError } from "../api.ts";
import { useI18n } from "../i18n/I18nProvider.tsx";
import { CheckoutView } from "./CheckoutView.tsx";
import type { ComponentProps } from "react";

const variants = ["routine", "local", "unusual"] as const;
const controls = ["frictionless", "longGap", "oneRecent"] as const;
type Scores = Record<(typeof variants)[number], number>
  & Partial<Record<(typeof controls)[number], number>>;
type Payment = {
  id: string;
  amountInKurus: number;
  state: "pending" | "scored" | "failed";
  score: number | null;
  modelVersion: string | null;
  comparison?: Scores | null;
};
type Config = { enabled: boolean; localCheckout: boolean };

function RiskScores({ scores }: { scores: Partial<Scores> }) {
  const { t, locale } = useI18n();
  const names = {
    routine: t("İstanbul · Olağan işlem"),
    local: t("İstanbul · Kontrol"),
    unusual: t("Londra · Olağandışı işlem"),
    frictionless: t("3DS ek doğrulama istemedi"),
    longGap: t("İşlem aralığı 1 dk yerine 20 dk"),
    oneRecent: t("Son saatte 4 yerine 1 işlem"),
  };
  const baseline = scores.local;
  const points = new Intl.NumberFormat(locale, {
    signDisplay: "exceptZero",
    maximumSignificantDigits: 5,
  });
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumSignificantDigits: 5,
  });
  return (
    <div className="mt-5">
      <h2 className="font-serif text-xl">{t("Sentetik demo risk skoru")}</h2>
      <dl className="mt-2 divide-y divide-[#302722]/15">
        {variants.map((key) => {
          const score = scores[key];
          if (score === undefined) return null;
          return (
            <div key={key} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-3">
              <dt className="text-sm font-semibold">{names[key]}</dt>
              <dd data-testid={`score-${key}`} className="break-all font-semibold tabular-nums text-[#762F40]">
                {percent.format(score)}
              </dd>
              <dd className="w-full text-xs leading-relaxed text-[#302722]/80">
                {key === "routine"
                  ? t("20 dk ara · Son saatte 1 işlem · 3DS ek doğrulama istemedi")
                  : t("1 dk ara · Son saatte 4 işlem · 3DS doğrulaması başarısız")}
              </dd>
            </div>
          );
        })}
      </dl>
      {scores.unusual !== undefined && baseline !== undefined && (
        <div className="mt-1 bg-[#EADBD5]/60 p-3 text-sm">
          <h3 className="font-semibold">{t("İstanbul kontrolüne göre değişim")}</h3>
          <p className="mb-3 mt-1 text-xs leading-relaxed">
            {t("Her karşılaştırmada yalnızca belirtilen koşul değişir.")}
          </p>
          <p className="font-semibold text-[#762F40]">
            {t("Londra − İstanbul (kontrol) · {delta} yüzde puan", {
              delta: points.format((scores.unusual - baseline) * 100),
            })}
          </p>
          <dl>
            {controls.map((key) => {
              const score = scores[key];
              if (score === undefined) return null;
              return (
                <div key={key} className="mt-3 border-t border-[#762F40]/20 pt-2">
                  <dt>{names[key]}</dt>
                  <dd className="mt-1 flex flex-wrap justify-between gap-x-2 break-all font-semibold tabular-nums text-[#762F40]">
                    <span data-testid={`score-${key}`}>{percent.format(score)}</span>
                    <span>{t("{delta} yüzde puan", { delta: points.format((score - baseline) * 100) })}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </div>
  );
}

export function DemoCheckout(props: ComponentProps<typeof CheckoutView>) {
  const { t, formatPrice } = useI18n();
  const [config, setConfig] = useState<Config | null>(null);
  const [scenario, setScenario] = useState("compare");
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
    if (attempt.current?.cartVersion !== props.cartVersion || attempt.current.expectedAmount !== amount) {
      attempt.current = { attempt: crypto.randomUUID(), cartVersion: props.cartVersion, expectedAmount: amount, scenario };
    }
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
    <section className="mx-auto max-w-xl px-5 py-8 text-[#302722]">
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
            <select value={scenario} disabled={busy || Boolean(attempt.current)} onChange={(event) => setScenario(event.target.value)} className="mt-2 block min-h-11 w-full border border-[#302722]/30 bg-white/50 p-2">
              <option value="compare">{t("Senaryoları karşılaştır")}</option>
              <option value="routine">{t("Olağan işlem")}</option>
              <option value="unusual">{t("Olağandışı işlem")}</option>
            </select>
          </label>
          {scenario === "compare" && (
            <p className="mb-5 text-sm leading-relaxed">
              {t("Spark, aynı sepet tutarı ve aynı modelle altı senaryoyu puanlar. Önceki işlem her senaryoda İstanbul’dadır.")}
            </p>
          )}
          <button type="button" disabled={busy || !amount} onClick={() => void submit()} className="min-h-11 w-full bg-[#762F40] px-4 text-white hover:bg-[#5C2331] disabled:opacity-50">
            {t(busy ? "Demo hazırlanıyor…" : "Demo ödemeyi tamamla")}
          </button>
        </>
      )}
      {payment && (
        <div role="status" className="space-y-2 border border-[#302722]/20 bg-white/40 p-4">
          <p className="font-semibold">{t("Demo ödeme tamamlandı")} · {formatPrice(payment.amountInKurus)}</p>
          {payment.state === "pending" && <p>{t("Analiz bekleniyor. Sonuç hazır olduğunda burada görünecek.")}</p>}
          {payment.state === "failed" && <p>{t("Analiz tamamlanamadı.")}</p>}
          {payment.state === "scored" && payment.score !== null && (
            <>
              <p className="break-all text-xs">{t("Model sürümü")} · {payment.modelVersion}</p>
              {scenario === "compare" && !payment.comparison
                ? <p>{t("Analiz tamamlanamadı.")}</p>
                : <RiskScores scores={payment.comparison ?? { [scenario]: payment.score }} />}
            </>
          )}
        </div>
      )}
      {payment && payment.state !== "pending" && (
        <button
          type="button"
          className="mt-4 min-h-11 w-full border border-[#762F40] px-4 font-medium text-[#762F40] hover:bg-[#EADBD5]/40"
          disabled={!amount}
          onClick={() => {
            attempt.current = null;
            setPayment(null);
          }}
        >
          {t("Yeni demo ödeme")}
        </button>
      )}
    </section>
  );
}
