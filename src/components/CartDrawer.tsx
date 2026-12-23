/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React from "react";
import {
  X,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { CartImportWarning, CartItem } from "../types.ts";
import {
  calculateOrderTotals,
  FREE_SHIPPING_THRESHOLD_KURUS,
} from "../utils/pricing.ts";
import { variantImage } from "../utils/productImages.ts";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import { useModalFocus } from "../utils/useModalFocus.ts";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  importWarnings?: CartImportWarning[];
  onDismissWarnings?: () => void;
  onUpdateQuantity: (productId: string, color: string, newQty: number) => void;
  onRemoveItem: (productId: string, color: string) => void;
  onProceedToCheckout: () => void;
  onContinueShopping: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  importWarnings = [],
  onDismissWarnings,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  onContinueShopping,
}) => {
  const { t, formatPrice } = useI18n();
  const dialogRef = useModalFocus(isOpen, onClose);
  if (!isOpen) return null;

  const hasUnavailableItem = items.some(
    (item) => item.availability && item.availability !== "available",
  );
  const warningReasonText = (warning: CartImportWarning) => {
    if (warning.reason === "out_of_stock") return t("Stok tükendiği için aktarılamadı.");
    if (warning.reason === "quantity_adjusted")
      return t("Stok nedeniyle adet {count} olarak güncellendi.", {
        count: warning.appliedQuantity,
      });
    if (warning.reason === "cart_limit")
      return t("Sepet kalem sınırı (50) aşıldığı için aktarılamadı.");
    return t("Artık satışta olmadığı için aktarılamadı.");
  };

  const {
    subtotalInKurus,
    shippingInKurus,
    totalInKurus,
    itemCount,
    freeShippingRemainingKurus,
  } = calculateOrderTotals(items);

  const freeShippingProgress = Math.min(
    100,
    Math.round((subtotalInKurus / FREE_SHIPPING_THRESHOLD_KURUS) * 100),
  );

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={t("Alışveriş Sepeti")}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#302722]/50 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-[#F6F2EB] shadow-2xl flex flex-col justify-between border-l border-[#302722]/15 animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-[#302722]/10 flex items-center justify-between bg-[#F6F2EB]">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#762F40]" />
              <h2 className="font-serif text-xl sm:text-2xl text-[#302722]">
                {" "}
                {t("Alışveriş Sepetiniz")}{" "}
              </h2>
              <span className="font-mono text-xs text-[#302722]/75">
                ({itemCount})
              </span>
            </div>
            <button
              onClick={onClose}
              className="min-h-11 min-w-11 inline-flex items-center justify-center -mr-2 text-[#302722]/75 hover:text-[#302722] rounded-xs cursor-pointer"
              aria-label={t("Sepeti kapat")}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Progress Indicator */}
          {items.length > 0 && (
            <div className="bg-[#EADBD5]/40 px-5 sm:px-6 py-3 border-b border-[#302722]/10 text-xs">
              {freeShippingRemainingKurus > 0 ? (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[#302722]/80">
                    <span>
                      {" "}
                      {t("Ücretsiz kargoya")}{" "}
                      <strong className="text-[#762F40] font-mono">
                        {formatPrice(freeShippingRemainingKurus)}
                      </strong>{" "}
                      {t("kaldı")}{" "}
                    </span>
                    <span className="font-mono">{freeShippingProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#302722]/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#762F40] rounded-full transition-all duration-300"
                      style={{ width: `${freeShippingProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="text-emerald-800 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>
                    {t("Tebrikler! Siparişinizde")}{" "}
                    <strong>{t("kargo ücretsiz")}</strong>.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Persistent Import Warnings Banner */}
          {importWarnings.length > 0 && (
            <div
              role="alert"
              className="mx-5 sm:mx-6 mt-4 p-3.5 bg-amber-50 border border-amber-300 rounded-xs text-xs text-amber-950 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>{t("Önceki sepetiniz aktarılırken bazı kalemler güncellendi")}</span>
                </div>
                {onDismissWarnings && (
                  <button
                    type="button"
                    onClick={onDismissWarnings}
                    className="text-amber-900 underline font-semibold shrink-0 cursor-pointer"
                  >
                    {t("Kapat")}
                  </button>
                )}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                {importWarnings.map((warning, idx) => (
                  <li key={`${warning.variantId || warning.productId}-${idx}`}>
                    <strong>{warning.label}</strong>: {warningReasonText(warning)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 divide-y divide-[#302722]/10">
            {items.length > 0 ? (
              items.map((item) => (
                <div
                  key={`${item.product.id}-${item.selectedColor}`}
                  className="py-4 first:pt-0 last:pb-0 flex gap-4"
                >
                  {/* Item Image */}
                  <div className="w-20 h-20 rounded-xs overflow-hidden bg-[#ECE6DD] shrink-0 border border-[#302722]/10">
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

                  {/* Item Info & Controls */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-sans font-medium text-sm text-[#302722] line-clamp-1">
                          {t(item.product.name)}
                        </h4>
                        <button
                          onClick={() =>
                            onRemoveItem(item.product.id, item.selectedColor)
                          }
                          className="text-[#302722]/75 hover:text-rose-700 min-h-11 min-w-11 shrink-0 inline-flex items-center justify-center -mt-3 -mr-3 cursor-pointer transition-colors"
                          aria-label={t("{product} ürününü sepetten çıkar", {
                            product: t(item.product.name),
                          })}
                          title={t("Ürünü çıkar")}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-xs text-[#302722]/75 mt-0.5 flex items-center gap-2">
                        <span>
                          {t("Renk:")} <strong>{t(item.selectedColor)}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {formatPrice(item.product.priceInKurus)}
                        </span>
                      </div>

                      {item.availability && item.availability !== "available" && (
                        <p
                          role="status"
                          className="mt-1 text-[11px] font-medium text-rose-700"
                        >
                          {item.availability === "unavailable"
                            ? t("Bu ürün artık satışta değil. Devam etmek için çıkarın.")
                            : item.availability === "out_of_stock"
                              ? t("Bu varyantın stoğu tükendi. Devam etmek için çıkarın.")
                              : t("Stokta yalnızca {count} adet kaldı. Adeti güncelleyin.", {
                                  count: item.availableStock ?? 0,
                                })}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      {/* Quantity Stepper */}
                      <div className="inline-flex items-center border border-[#302722]/20 rounded-xs bg-[#ECE6DD]/40">
                        <button
                          onClick={() =>
                            onUpdateQuantity(
                              item.product.id,
                              item.selectedColor,
                              item.quantity - 1,
                            )
                          }
                          className="min-h-11 min-w-11 inline-flex items-center justify-center text-[#302722] hover:text-[#762F40] cursor-pointer"
                          aria-label={t("Adet azalt")}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-semibold text-[#302722]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            onUpdateQuantity(
                              item.product.id,
                              item.selectedColor,
                              item.quantity + 1,
                            )
                          }
                          className="min-h-11 min-w-11 inline-flex items-center justify-center text-[#302722] hover:text-[#762F40] cursor-pointer"
                          aria-label={t("Adet artır")}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Total Item Price */}
                      <span className="font-mono font-semibold text-sm text-[#302722] tabular-nums">
                        {formatPrice(item.product.priceInKurus * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              /* Empty Cart State */
              <div className="py-16 text-center flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-[#EADBD5]/50 flex items-center justify-center text-[#302722]/75 mb-4">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="font-serif text-xl text-[#302722] mb-1">
                  {" "}
                  {t("Sepetiniz Henüz Boş")}{" "}
                </h3>
                <p className="text-xs text-[#302722]/70 max-w-xs mb-6 font-light">
                  {" "}
                  {t(
                    "Kupalar, mumlar ve ev tekstili koleksiyonumuza göz atmaya ne dersiniz?",
                  )}{" "}
                </p>
                <button
                  onClick={() => {
                    onClose();
                    onContinueShopping();
                  }}
                  className="px-5 py-2.5 bg-[#302722] text-[#F6F2EB] text-xs font-semibold uppercase tracking-wider rounded-xs hover:bg-[#762F40] transition-colors cursor-pointer"
                >
                  {" "}
                  {t("Koleksiyonu İncele")}{" "}
                </button>
              </div>
            )}
          </div>

          {/* Footer with Subtotals & Checkout CTA */}
          {items.length > 0 && (
            <div className="p-5 sm:p-6 border-t border-[#302722]/10 bg-[#ECE6DD]/40 space-y-4">
              <div className="space-y-1.5 text-xs text-[#302722]/80">
                <div className="flex justify-between">
                  <span>{t("Ara Toplam")}</span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(subtotalInKurus)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t("Kargo Ücreti")}</span>
                  <span className="font-mono tabular-nums">
                    {shippingInKurus === 0 ? (
                      <span className="text-emerald-700 font-semibold">
                        {t("ÜCRETSİZ")}
                      </span>
                    ) : (
                      formatPrice(shippingInKurus)
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#302722] pt-2 border-t border-[#302722]/10">
                  <span className="font-serif">{t("Genel Toplam")}</span>
                  <span className="font-mono text-lg text-[#762F40] tabular-nums">
                    {formatPrice(totalInKurus)}
                  </span>
                </div>
              </div>

              <button
                disabled={hasUnavailableItem}
                onClick={() => {
                  onClose();
                  onProceedToCheckout();
                }}
                className="w-full py-3.5 px-4 bg-[#762F40] text-[#F6F2EB] font-semibold text-xs uppercase tracking-wider rounded-xs hover:bg-[#5C2331] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <span>{t("Siparişi Tamamla")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {hasUnavailableItem && (
                <p role="alert" className="text-[11px] text-center text-rose-700 font-medium">
                  {t("Ödemeye geçmeden önce stok/satış uyarısı olan kalemleri güncelleyin.")}
                </p>
              )}

              <p className="text-[11px] text-center text-[#302722]/75">
                {" "}
                {t(
                  "Sepetiniz bu tarayıcı oturumunda 7 gün saklanır; çıkış veya çerez temizliğinde sıfırlanır.",
                )}{" "}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
