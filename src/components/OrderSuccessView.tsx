/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";
import { OrderConfirmationData } from "../types.ts";
import { TicketSymbol } from "./TicketLogo.tsx";
import { variantImage } from "../utils/productImages.ts";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import {
  CheckCircle2,
  Package,
  Truck,
  MapPin,
  Clock,
  Printer,
  ArrowRight,
  Copy,
  Check,
  Search,
} from "lucide-react";

interface OrderSuccessViewProps {
  order: OrderConfirmationData;
  onContinueShopping: () => void;
  onTrackOrderDirectly?: (orderId: string) => void;
}

export const OrderSuccessView: React.FC<OrderSuccessViewProps> = ({
  order,
  onContinueShopping,
}) => {
  const { t, formatPrice, formatOrderDate } = useI18n();
  const [copied, setCopied] = useState(false);
  const [trackingNumberInput, setTrackingNumberInput] = useState("");
  const [queriedStatus, setQueriedStatus] = useState<string | null>(null);

  const handleCopy = () => {
    navigator.clipboard.writeText(order.orderId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTrackSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingNumberInput.trim()) return;
    setQueriedStatus(trackingNumberInput.trim());
  };

  return (
    <div className="py-10 sm:py-16 bg-[#F6F2EB]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        {/* Top Gratitude & Notice */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-emerald-900/10 text-emerald-800 mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <span className="text-[11px] uppercase tracking-[0.25em] font-semibold text-[#762F40] block mb-1">
            {" "}
            {t("Siparişiniz Başarıyla Alındı")}{" "}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#302722]">
            {" "}
            {t("Teşekkür Ederiz,")} {order.customer.fullName}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-[#302722]/70 max-w-md mx-auto font-light">
            {" "}
            {t("Sipariş onayınız ve detaylar")}{" "}
            <strong>{order.customer.email}</strong>{" "}
            {t("adresine iletildi.")}{" "}
          </p>
        </div>

        {/* Cozi Home-INSPIRED PHYSICAL PASS / RECEIPT ARTIFACT */}
        <div className="relative bg-[#F6F2EB] border border-[#302722]/20 rounded-xs shadow-xl overflow-hidden mb-8">
          {/* Header Ticket Section */}
          <div className="bg-[#302722] text-[#F6F2EB] p-6 sm:p-8 relative">
            {/* Top Left Ticket Badge */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TicketSymbol size="md" />
                <span className="text-xs uppercase tracking-[0.25em] font-mono font-semibold">
                  {" "}
                  <span lang="en">Cozi Home</span> {t("SİPARİŞ FİŞİ")}{" "}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#F6F2EB]/70">
                {formatOrderDate(order.date)}
              </span>
            </div>

            {/* Reference Number in Large Display Font */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
              <div>
                <span className="text-[11px] uppercase tracking-widest text-[#EADBD5]/70 block font-mono">
                  {" "}
                  {t("SİPARİŞ NUMARASI")}{" "}
                </span>
                <span className="font-mono text-lg sm:text-2xl font-bold tracking-wider break-all text-[#F6F2EB]">
                  {order.orderId}
                </span>
              </div>

              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F6F2EB]/15 hover:bg-[#F6F2EB]/25 rounded-xs text-xs font-mono text-[#F6F2EB] transition-colors self-start sm:self-auto cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? t("Kopyalandı") : t("Kodu Kopyala")}</span>
              </button>
            </div>
          </div>

          {/* Ticket Perforated Tear Line with Circular Notches on Left and Right */}
          <div className="relative h-6 bg-[#F6F2EB] flex items-center">
            {/* Left Notch */}
            <span className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#EADBD5] border border-[#302722]/20 z-10" />
            {/* Dashed Line */}
            <div className="w-full border-b-2 border-dashed border-[#302722]/25" />
            {/* Right Notch */}
            <span className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#EADBD5] border border-[#302722]/20 z-10" />
          </div>

          {/* Body Section: Live Order Timeline */}
          <div className="p-6 sm:p-8 bg-[#F6F2EB]">
            <div className="mb-8">
              <p className="text-xs font-semibold text-[#762F40] mb-4">
                {t("CANLI SİPARİŞ DURUMU")}
              </p>
              {order.status === "cancelled" ? (
                <p role="status" className="text-red-700 text-sm">
                  {t("İptal edildi")}
                </p>
              ) : (
                <ol className="grid grid-cols-4 gap-2 text-center">
                  {["Alındı", "Hazırlanıyor", "Kargoda", "Teslim edildi"].map(
                    (label, index) => {
                      const current =
                        { preparing: 1, shipped: 2, delivered: 3 }[
                          order.status || "preparing"
                        ] ?? 1;
                      return (
                        <li
                          key={label}
                          className={
                            index <= current
                              ? "text-[#762F40]"
                              : "text-stone-400"
                          }
                        >
                          <span
                            className={`mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full text-xs ${index <= current ? "bg-[#762F40] text-white" : "border border-stone-300"}`}
                          >
                            {index < current ? "✓" : index + 1}
                          </span>
                          <span className="text-[11px]">{t(label)}</span>
                        </li>
                      );
                    },
                  )}
                </ol>
              )}
            </div>

            {/* Delivery Info Block */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#ECE6DD]/40 p-4 rounded-xs border border-[#302722]/10 text-xs mb-6">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#302722]/75 font-medium block mb-1">
                  {" "}
                  {t("Teslimat Adresi")}{" "}
                </span>
                <p className="font-semibold text-[#302722]">
                  {order.customer.fullName}
                </p>
                <p className="text-[#302722]/80">{order.customer.address}</p>
                <p className="text-[#302722]/80">
                  {order.customer.district} / {order.customer.city} ·{" "}
                  {order.customer.postalCode}
                </p>
                <p className="text-[#302722]/75 mt-1">{order.customer.phone}</p>
              </div>

              <div>
                <span className="text-[11px] uppercase tracking-wider text-[#302722]/75 font-medium block mb-1">
                  {" "}
                  {t("Tahmini Teslimat & Ödeme")}{" "}
                </span>
                <p className="font-semibold text-[#762F40]">
                  {formatOrderDate(order.estimatedDelivery, true)}
                </p>
                <p className="text-[#302722]/80 mt-1">
                  {" "}
                  {t("Yöntem:")}{" "}
                  {order.customer.paymentMethod === "card_demo"
                    ? t("Kredi Kartı (Simülasyon)")
                    : t("Kapıda Ödeme")}
                </p>
                <span className="inline-block mt-2 px-2 py-0.5 bg-emerald-800/10 text-emerald-800 text-[11px] font-medium rounded-xs">
                  {" "}
                  {t(
                    order.customer.paymentMethod === "card_demo"
                      ? "Ödeme Onaylandı · Demo Modu"
                      : "Ödeme teslimatta alınacak · Demo",
                  )}{" "}
                </span>
              </div>
            </div>

            {/* Purchased Items List */}
            <div className="border-t border-[#302722]/10 pt-4 mb-6">
              <span className="text-[11px] uppercase tracking-wider text-[#302722]/75 font-medium block mb-3 font-mono">
                {" "}
                {t("PAKET İÇERİĞİ (")}
                {order.items.length} {t("KALEM)")}{" "}
              </span>

              <div className="space-y-3">
                {order.items.map((item) => (
                  <div
                    key={`${item.product.id}-${item.selectedColor}`}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xs overflow-hidden bg-[#ECE6DD] shrink-0 border border-[#302722]/10">
                        <ImageWithFallback
                          src={variantImage(
                            item.product,
                            item.product.colors.find(
                              (color) =>
                                color.id === item.variantId ||
                                color.name === item.selectedColor,
                            ),
                          )}
                          alt={t(item.product.name)}
                          fallbackTitle={t(item.product.name)}
                          containerClassName="w-full h-full"
                        />
                      </div>
                      <div>
                        <span className="font-medium text-[#302722] block">
                          {t(item.product.name)}
                        </span>
                        <span className="text-[11px] text-[#302722]/75">
                          {t(item.selectedColor)} {t("· Adet:")} {item.quantity}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-sm text-[#302722] tabular-nums">
                      {formatPrice(item.product.priceInKurus * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Costs Recap */}
            <div className="border-t border-[#302722]/10 pt-4 space-y-1.5 text-xs text-[#302722]/80">
              <div className="flex justify-between">
                <span>{t("Ara Toplam")}</span>
                <span className="font-mono">
                  {formatPrice(order.subtotalInKurus)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{t("Kargo")}</span>
                <span className="font-mono">
                  {order.shippingInKurus === 0
                    ? t("Ücretsiz")
                    : formatPrice(order.shippingInKurus)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#302722] pt-2 border-t border-[#302722]/10">
                <span className="font-serif">{t("Genel Toplam")}</span>
                <span className="font-mono text-lg text-[#762F40]">
                  {formatPrice(order.totalInKurus)}
                </span>
              </div>
            </div>

            {/* Ticket Barcode / Stamp Aesthetic Detail */}
            <div className="mt-8 pt-4 border-t border-dashed border-[#302722]/20 flex items-center justify-between">
              <div className="flex items-center gap-1">
                {/* Visual Barcode Graphic */}
                <div className="flex items-end gap-0.5 h-6">
                  {[2, 4, 1, 3, 2, 5, 2, 1, 4, 2, 3, 1, 4, 2, 5, 2].map(
                    (h, i) => (
                      <span
                        key={i}
                        className="bg-[#302722] w-0.5"
                        style={{ height: `${h * 5}px` }}
                      />
                    ),
                  )}
                </div>
                <span className="font-mono text-[9px] text-[#302722]/75 ml-2">
                  *{order.orderId}*
                </span>
              </div>

              <button
                onClick={() => window.print()}
                className="text-xs font-medium text-[#302722]/70 hover:text-[#762F40] inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t("Yazdır")}</span>
              </button>
            </div>
          </div>
        </div>

        {/* DEDICATED ORDER TRACKING SECTION (Requested by User) */}
        <div className="bg-[#ECE6DD]/60 border border-[#302722]/15 rounded-xs p-6 mb-8 text-left">
          <div className="flex items-center gap-2 mb-2">
            <Search className="w-4 h-4 text-[#762F40]" />
            <h3 className="font-serif text-lg text-[#302722]">
              {" "}
              {t("Sipariş Takip Sorgulama")}{" "}
            </h3>
          </div>
          <p className="text-xs text-[#302722]/70 mb-4 font-light">
            {" "}
            {t(
              "Sipariş numaranızı yazarak kargo ve atölye hazırlık sürecini anlık olarak sorgulayabilirsiniz.",
            )}{" "}
          </p>

          <form onSubmit={handleTrackSearch} className="flex gap-2">
            <input
              type="text"
              aria-label={t("Sipariş numarası")}
              value={trackingNumberInput}
              onChange={(e) => setTrackingNumberInput(e.target.value)}
              placeholder={t("Örn: TK-2026-8491")}
              className="flex-1 bg-[#F6F2EB] border border-[#302722]/20 rounded-xs px-3.5 py-2 text-xs text-[#302722] font-mono focus:outline-hidden focus:border-[#762F40]"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#302722] text-[#F6F2EB] text-xs font-semibold uppercase tracking-wider rounded-xs hover:bg-[#762F40] transition-colors cursor-pointer"
            >
              {" "}
              {t("Sorgula")}{" "}
            </button>
          </form>

          {queriedStatus && (
            <div className="mt-3 p-3 bg-[#F6F2EB] border border-[#762F40]/30 rounded-xs text-xs text-[#302722] animate-in fade-in">
              {queriedStatus.toLowerCase() === order.orderId.toLowerCase()
                ? t(
                    {
                      preparing: "Hazırlanıyor",
                      shipped: "Kargoda",
                      delivered: "Teslim edildi",
                      cancelled: "İptal edildi",
                    }[order.status || "preparing"],
                  )
                : t("Sipariş bulunamadı.")}
            </div>
          )}
        </div>

        {/* Action Button */}
        <div className="text-center">
          <button
            onClick={onContinueShopping}
            className="px-8 py-3.5 bg-[#762F40] text-[#F6F2EB] font-semibold text-xs uppercase tracking-wider rounded-xs hover:bg-[#5C2331] transition-colors inline-flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <span>{t("Alışverişe Devam Et")}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
