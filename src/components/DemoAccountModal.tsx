/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";
import {
  X,
  User,
  Package,
  MapPin,
  Search,
  CheckCircle2,
  Clock,
  ExternalLink,
} from "lucide-react";
import { TicketSymbol } from "./TicketLogo.tsx";
import { OrderConfirmationData } from "../types.ts";
import { useModalFocus } from "../utils/useModalFocus.ts";

interface DemoAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  recentOrders: OrderConfirmationData[];
  onSelectOrderToView?: (order: OrderConfirmationData) => void;
  historyError?: string;
  onRetry?: () => void;
  onSignOut?: () => Promise<void>;
}

export const DemoAccountModal: React.FC<DemoAccountModalProps> = ({
  isOpen,
  onClose,
  recentOrders,
  onSelectOrderToView,
  historyError,
  onRetry,
  onSignOut,
}) => {
  const { t, formatPrice, formatOrderDate } = useI18n();
  const dialogRef = useModalFocus(isOpen, onClose);
  const [activeTab, setActiveTab] = useState<
    "tracking" | "orders" | "addresses"
  >("tracking");
  const [searchTrackingId, setSearchTrackingId] = useState("");
  const [trackingResult, setTrackingResult] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  if (!isOpen) return null;

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTrackingId.trim()) return;

    setTrackingResult(searchTrackingId.trim());
  };

  const matched = recentOrders.find(
    (order) => order.orderId.toLowerCase() === trackingResult?.toLowerCase(),
  );
  const statusLabels: Record<string, string> = {
    preparing: "Hazırlanıyor",
    shipped: "Kargoda",
    delivered: "Teslim edildi",
    cancelled: "İptal edildi",
  };
  const trackingMessage = matched
    ? t("Sipariş #{id}: {status}. Tahmini teslimat: {delivery}.", {
        id: matched.orderId,
        status: t(statusLabels[matched.status || "preparing"]),
        delivery: formatOrderDate(matched.estimatedDelivery, true),
      })
    : t("Sipariş bulunamadı.");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#302722]/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-lg bg-[#F6F2EB] rounded-xs shadow-2xl border border-[#302722]/20 overflow-hidden flex flex-col max-h-[85vh]"
        role="dialog"
        aria-modal="true"
        aria-label={t("Demo Müşteri Hesabı")}
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-[#302722]/10 bg-[#302722] text-[#F6F2EB] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TicketSymbol size="sm" />
            <div>
              <h2 className="font-serif text-lg leading-none">
                {t("Bu tarayıcıdaki demo siparişler")}
              </h2>
              <span className="text-[10px] font-mono tracking-wider text-[#EADBD5]/70">
                {" "}
                {t("MİSAFİR OTURUMU · 7 GÜN")}{" "}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-[#F6F2EB]/60 hover:text-[#F6F2EB] rounded-xs cursor-pointer"
            aria-label={t("Kapat")}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-[#302722]/10 bg-[#ECE6DD]/40 text-xs font-semibold uppercase tracking-wider">
          <button
            onClick={() => setActiveTab("tracking")}
            className={`flex-1 py-3 px-2 text-center transition-colors cursor-pointer border-b-2 ${
              activeTab === "tracking"
                ? "border-[#762F40] text-[#762F40] bg-[#F6F2EB]"
                : "border-transparent text-[#302722]/60 hover:text-[#302722]"
            }`}
          >
            {" "}
            {t("Sipariş Takibi")}{" "}
          </button>
          <button
            onClick={() => setActiveTab("orders")}
            className={`flex-1 py-3 px-2 text-center transition-colors cursor-pointer border-b-2 ${
              activeTab === "orders"
                ? "border-[#762F40] text-[#762F40] bg-[#F6F2EB]"
                : "border-transparent text-[#302722]/60 hover:text-[#302722]"
            }`}
          >
            {" "}
            {t("Siparişlerim (")}
            {recentOrders.length})
          </button>
          <button
            onClick={() => setActiveTab("addresses")}
            className={`flex-1 py-3 px-2 text-center transition-colors cursor-pointer border-b-2 ${
              activeTab === "addresses"
                ? "border-[#762F40] text-[#762F40] bg-[#F6F2EB]"
                : "border-transparent text-[#302722]/60 hover:text-[#302722]"
            }`}
          >
            {" "}
            {t("Kayıtlı Adresler")}{" "}
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 text-left space-y-4">
          {historyError && (
            <div role="alert" className="text-sm text-red-800">
              {t(historyError)}{" "}
              <button onClick={onRetry} className="underline">
                {t("Tekrar Dene")}
              </button>
            </div>
          )}
          {signOutError && (
            <p role="alert" className="text-sm text-red-800">
              {signOutError}
            </p>
          )}
          {/* TAB 1: SİPARİŞ TAKİBİ */}
          {activeTab === "tracking" && (
            <div className="space-y-4">
              <div>
                <h3 className="font-serif text-lg text-[#302722] mb-1">
                  {" "}
                  {t("Kargo ve Paket Durumu Sorgula")}{" "}
                </h3>
                <p className="text-xs text-[#302722]/70 font-light">
                  {" "}
                  {t("Sipariş numaranızı (örneğin:")}{" "}
                  <strong>TK-2026-8491</strong>
                  {t(
                    ") girerek teslimat rotasını canlı takip edebilirsiniz.",
                  )}{" "}
                </p>
              </div>

              <form onSubmit={handleTrackSubmit} className="space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#302722]/40 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      aria-label={t("Sipariş numarası")}
                      value={searchTrackingId}
                      onChange={(e) => setSearchTrackingId(e.target.value)}
                      placeholder="TK-2026-..."
                      className="w-full bg-[#ECE6DD]/60 border border-[#302722]/20 rounded-xs pl-9 pr-3 py-2 text-xs font-mono text-[#302722] uppercase focus:outline-hidden focus:border-[#762F40]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#762F40] text-[#F6F2EB] text-xs font-semibold uppercase tracking-wider rounded-xs hover:bg-[#5C2331] transition-colors cursor-pointer"
                  >
                    {" "}
                    {t("Sorgula")}{" "}
                  </button>
                </div>

                {trackingResult && (
                  <div className="p-3 bg-[#EADBD5]/50 border border-[#762F40]/20 rounded-xs text-xs text-[#302722] leading-relaxed">
                    <div className="flex items-center gap-1.5 font-semibold text-[#762F40] mb-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t("Sorgu Sonucu")}</span>
                    </div>
                    {trackingMessage}
                  </div>
                )}
              </form>
            </div>
          )}

          {/* TAB 2: GEÇMİŞ SİPARİŞLER */}
          {activeTab === "orders" && (
            <div className="space-y-3">
              {recentOrders.length > 0 ? (
                recentOrders.map((order) => (
                  <div
                    key={order.orderId}
                    className="p-3.5 bg-[#ECE6DD]/40 border border-[#302722]/10 rounded-xs flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#762F40] block">
                        {order.orderId}
                      </span>
                      <span className="text-[11px] text-[#302722]/60 block">
                        {formatOrderDate(order.date)} · {order.items.length}{" "}
                        {t("Kalem")}{" "}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#302722]">
                        {formatPrice(order.totalInKurus)}
                      </span>
                    </div>

                    <button
                      onClick={() => {
                        if (onSelectOrderToView) onSelectOrderToView(order);
                        onClose();
                      }}
                      className="px-3 py-1.5 border border-[#302722]/20 hover:border-[#762F40] rounded-xs text-[11px] font-medium text-[#302722] hover:text-[#762F40] flex items-center gap-1 cursor-pointer"
                    >
                      <span>{t("Fişi Gör")}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-[#302722]/60">
                  <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p className="text-xs">
                    {t(
                      "Henüz bu oturumda verilmiş bir siparişiniz bulunmuyor.",
                    )}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: KAYITLI ADRESLER */}
          {activeTab === "addresses" && (
            <div className="space-y-3 text-xs">
              <p>
                {t(
                  "Ayrı bir adres defteri yoktur. Demo adresiniz ilgili siparişin ayrıntılarında gösterilir.",
                )}
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[#ECE6DD]/60 border-t border-[#302722]/10 flex items-center justify-between text-xs text-[#302722]/60">
          {onSignOut && (
            <button
              className="underline text-left mr-3"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                setSignOutError("");
                try {
                  await onSignOut();
                } catch {
                  setSignOutError(t("Çıkış tamamlanamadı. Yeniden deneyin."));
                } finally {
                  setSigningOut(false);
                }
              }}
            >
              {t("Bu tarayıcıdaki sipariş erişimini kapat")}
            </button>
          )}
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#302722] text-[#F6F2EB] rounded-xs font-medium hover:bg-[#762F40] transition-colors"
          >
            {" "}
            {t("Kapat")}{" "}
          </button>
        </div>
      </div>
    </div>
  );
};
