/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState, useRef } from "react";
import { submitOrder, RequestError } from "../api.ts";
import { useCatalog } from "../CatalogProvider.tsx";
import {
  CartItem,
  CheckoutFormData,
  OrderConfirmationData,
  ServerCartData,
} from "../types.ts";
import { calculateOrderTotals, validateCheckout } from "../utils/pricing.ts";
import { variantImage } from "../utils/productImages.ts";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import { TicketSymbol } from "./TicketLogo.tsx";
import {
  ShieldAlert,
  ArrowLeft,
  Lock,
  CreditCard,
  Truck,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

interface CheckoutViewProps {
  cartItems: CartItem[];
  cartVersion?: number;
  cartTotals?: {
    subtotalInKurus: number;
    shippingInKurus: number;
    totalInKurus: number;
  };
  onBackToCart: () => void;
  onCartUpdated?: (cart: ServerCartData) => void;
  onRefreshCart?: () => Promise<void>;
  onOrderCompleted: (order: OrderConfirmationData) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  cartItems,
  cartVersion = 1,
  cartTotals,
  onBackToCart,
  onCartUpdated,
  onRefreshCart,
  onOrderCompleted,
}) => {
  const { t, formatPrice } = useI18n();
  const { reload } = useCatalog();
  const fallbackTotals = calculateOrderTotals(cartItems);
  const subtotalInKurus =
    cartTotals?.subtotalInKurus || fallbackTotals.subtotalInKurus;
  const shippingInKurus =
    cartItems.length > 0
      ? (cartTotals?.shippingInKurus ?? fallbackTotals.shippingInKurus)
      : 0;
  const totalInKurus = cartTotals?.totalInKurus || fallbackTotals.totalInKurus;

  const [formData, setFormData] = useState<CheckoutFormData>({
    fullName: "",
    email: "",
    phone: "",
    address: "",
    city: "İstanbul",
    district: "",
    postalCode: "",
    paymentMethod: "card_demo",
    orderNotes: "",
  });

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const pendingAttempt = useRef<{
      cart: CartItem[];
      cartVersion: number;
      expectedTotals: {
        subtotalInKurus: number;
        shippingInKurus: number;
        totalInKurus: number;
      };
      customer: CheckoutFormData;
      key: string;
    } | null>(null),
    submitting = useRef(false);
  const [needsRetry, setNeedsRetry] = useState(false);

  const sendAttempt = async (
    attempt: NonNullable<typeof pendingAttempt.current>,
  ) => {
    if (submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const order = await submitOrder(
        attempt.cart,
        attempt.cartVersion,
        attempt.expectedTotals,
        attempt.customer,
        attempt.key,
      );
      pendingAttempt.current = null;
      setNeedsRetry(false);
      onOrderCompleted(order);
    } catch (error) {
      const knownRejection =
        error instanceof RequestError && error.status < 500;
      setSubmitError(
        knownRejection
          ? (error as Error).message
          : "Sipariş sonucu doğrulanamadı. Yeniden kontrol edin.",
      );
      if (knownRejection) {
        pendingAttempt.current = null;
        setNeedsRetry(false);
        if (error instanceof RequestError && error.details?.cart) {
          onCartUpdated?.(error.details.cart);
        } else {
          await onRefreshCart?.();
        }
        await reload();
      } else setNeedsRetry(true);
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  // Field change handler
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    // Revalidate modified field
    if (touched[name]) {
      const currentErrors = validateCheckout({ ...formData, [name]: value });
      setErrors((prev) => ({
        ...prev,
        [name]: currentErrors[name] || "",
      }));
    }
  };

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const currentErrors = validateCheckout(formData);
    setErrors((prev) => ({
      ...prev,
      [field]: currentErrors[field] || "",
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    if (!cartItems.length) {
      setSubmitError("Sepetiniz boş. Sipariş oluşturmak için ürün ekleyin.");
      return;
    }

    // Mark all fields as touched
    const allTouched: Record<string, boolean> = {
      fullName: true,
      email: true,
      phone: true,
      address: true,
      city: true,
      district: true,
      postalCode: true,
    };
    setTouched(allTouched);

    const validationErrors = validateCheckout(formData);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      // Scroll to first error
      const firstErrorField = Object.keys(validationErrors)[0];
      const el = document.getElementById(firstErrorField);
      if (el) el.focus();
      return;
    }

    pendingAttempt.current = {
      cart: structuredClone(cartItems),
      cartVersion,
      expectedTotals: {
        subtotalInKurus,
        shippingInKurus,
        totalInKurus,
      },
      customer: { ...formData },
      key: crypto.randomUUID(),
    };
    await sendAttempt(pendingAttempt.current);
  };

  return (
    <div className="py-8 sm:py-12 bg-[#F6F2EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Navigation Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={onBackToCart}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#302722]/70 hover:text-[#762F40] transition-colors py-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t("Sepete Dön")}</span>
          </button>

          <div className="flex items-center gap-1.5 text-xs text-[#302722]/60 font-mono">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            <span>{t("Demo Ödeme")}</span>
          </div>
        </div>

        {/* Demo Disclaimer Banner (Mandatory Requirement) */}
        <div className="mb-8 p-4 bg-[#EADBD5]/60 border border-[#762F40]/30 rounded-xs flex items-start gap-3 shadow-xs">
          <ShieldAlert className="w-5 h-5 text-[#762F40] shrink-0 mt-0.5" />
          <div className="text-xs text-[#302722] leading-relaxed">
            <strong className="font-semibold text-[#762F40] block mb-0.5">
              {" "}
              {t("Demo Ödeme — Gerçek Para Çekilmez")}{" "}
            </strong>{" "}
            {t(
              "Yalnızca kurgu iletişim ve adres bilgileri kullanın. Gerçek sipariş, teslimat veya tahsilat yapılmaz.",
            )}{" "}
          </div>
        </div>

        {/* Form and Summary 2-Column Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Checkout Form (7 cols) */}
          <div className="lg:col-span-7 bg-[#F6F2EB] border border-[#302722]/10 rounded-xs p-6 sm:p-8 shadow-xs">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {submitError && (
                <div
                  role="alert"
                  className="border border-red-300 bg-red-50 p-4 text-sm text-red-800"
                >
                  {t(submitError)}
                  {needsRetry && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      className="block mt-3 underline font-semibold"
                      onClick={() => {
                        if (pendingAttempt.current)
                          void sendAttempt(pendingAttempt.current);
                      }}
                    >
                      {t("Sipariş Sonucunu Kontrol Et")}
                    </button>
                  )}
                </div>
              )}
              <fieldset
                disabled={isSubmitting || needsRetry}
                className="space-y-6 border-0 p-0 m-0 min-w-0"
              >
                {/* Step 1: Contact Information */}
                <div>
                  <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[#302722]/10">
                    <span className="w-5 h-5 rounded-full bg-[#302722] text-[#F6F2EB] text-[10px] font-mono flex items-center justify-center font-bold">
                      1
                    </span>
                    <h2 className="font-serif text-lg sm:text-xl text-[#302722]">
                      {" "}
                      {t("İletişim Bilgileri (Misafir Alışverişi)")}{" "}
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="fullName"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                      >
                        {" "}
                        {t("Ad ve Soyad *")}{" "}
                      </label>
                      <input
                        id="fullName"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        value={formData.fullName}
                        onChange={handleChange}
                        onBlur={() => handleBlur("fullName")}
                        aria-invalid={!!(errors.fullName && touched.fullName)}
                        aria-describedby={
                          errors.fullName && touched.fullName
                            ? "fullName-error"
                            : undefined
                        }
                        placeholder={t("Örn: Pelin Zeynep Kaya")}
                        className={`w-full bg-[#ECE6DD]/60 border rounded-xs px-3.5 py-2.5 text-sm text-[#302722] placeholder-[#302722]/40 focus:outline-hidden ${
                          errors.fullName && touched.fullName
                            ? "border-rose-600 focus:border-rose-600"
                            : "border-[#302722]/20 focus:border-[#762F40]"
                        }`}
                      />
                      {errors.fullName && touched.fullName && (
                        <p
                          id="fullName-error"
                          className="mt-1 text-xs text-rose-600 flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{t(errors.fullName)}</span>
                        </p>
                      )}
                    </div>

                    {/* Email */}
                    <div>
                      <label
                        htmlFor="email"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                      >
                        {" "}
                        {t("E-posta Adresi *")}{" "}
                      </label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={formData.email}
                        onChange={handleChange}
                        onBlur={() => handleBlur("email")}
                        aria-invalid={!!(errors.email && touched.email)}
                        aria-describedby={
                          errors.email && touched.email
                            ? "email-error"
                            : undefined
                        }
                        placeholder="isim@ornek.com"
                        className={`w-full bg-[#ECE6DD]/60 border rounded-xs px-3.5 py-2.5 text-sm text-[#302722] placeholder-[#302722]/40 focus:outline-hidden ${
                          errors.email && touched.email
                            ? "border-rose-600 focus:border-rose-600"
                            : "border-[#302722]/20 focus:border-[#762F40]"
                        }`}
                      />
                      {errors.email && touched.email && (
                        <p
                          id="email-error"
                          className="mt-1 text-xs text-rose-600 flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{t(errors.email)}</span>
                        </p>
                      )}
                    </div>

                    {/* Phone */}
                    <div>
                      <label
                        htmlFor="phone"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                      >
                        {" "}
                        {t("Telefon Numarası *")}{" "}
                      </label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        value={formData.phone}
                        onChange={handleChange}
                        onBlur={() => handleBlur("phone")}
                        aria-invalid={!!(errors.phone && touched.phone)}
                        aria-describedby={
                          errors.phone && touched.phone
                            ? "phone-error"
                            : undefined
                        }
                        placeholder="0532 000 00 00"
                        className={`w-full bg-[#ECE6DD]/60 border rounded-xs px-3.5 py-2.5 text-sm text-[#302722] placeholder-[#302722]/40 focus:outline-hidden ${
                          errors.phone && touched.phone
                            ? "border-rose-600 focus:border-rose-600"
                            : "border-[#302722]/20 focus:border-[#762F40]"
                        }`}
                      />
                      {errors.phone && touched.phone && (
                        <p
                          id="phone-error"
                          className="mt-1 text-xs text-rose-600 flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{t(errors.phone)}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Step 2: Delivery Address */}
                <div className="pt-4 border-t border-[#302722]/10">
                  <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[#302722]/10">
                    <span className="w-5 h-5 rounded-full bg-[#302722] text-[#F6F2EB] text-[10px] font-mono flex items-center justify-center font-bold">
                      2
                    </span>
                    <h2 className="font-serif text-lg sm:text-xl text-[#302722]">
                      {" "}
                      {t("Teslimat Adresi")}{" "}
                    </h2>
                  </div>

                  <div className="space-y-4">
                    {/* Street Address */}
                    <div>
                      <label
                        htmlFor="address"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                      >
                        {" "}
                        {t(
                          "Açık Adres (Cadde, Mahalle, Sokak, No, Daire) *",
                        )}{" "}
                      </label>
                      <textarea
                        id="address"
                        name="address"
                        rows={2}
                        autoComplete="street-address"
                        value={formData.address}
                        onChange={handleChange}
                        onBlur={() => handleBlur("address")}
                        aria-invalid={!!(errors.address && touched.address)}
                        aria-describedby={
                          errors.address && touched.address
                            ? "address-error"
                            : undefined
                        }
                        placeholder="Teşvikiye Mah. Şakayık Sok. No: 18 D: 4"
                        className={`w-full bg-[#ECE6DD]/60 border rounded-xs px-3.5 py-2 text-sm text-[#302722] placeholder-[#302722]/40 focus:outline-hidden ${
                          errors.address && touched.address
                            ? "border-rose-600 focus:border-rose-600"
                            : "border-[#302722]/20 focus:border-[#762F40]"
                        }`}
                      />
                      {errors.address && touched.address && (
                        <p
                          id="address-error"
                          className="mt-1 text-xs text-rose-600 flex items-center gap-1"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{t(errors.address)}</span>
                        </p>
                      )}
                    </div>

                    {/* City, District, Postal Code */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor="city"
                          className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                        >
                          {" "}
                          {t("Şehir *")}{" "}
                        </label>
                        <select
                          id="city"
                          name="city"
                          value={formData.city}
                          onChange={handleChange}
                          className="w-full bg-[#ECE6DD]/60 border border-[#302722]/20 rounded-xs px-3 py-2.5 text-sm text-[#302722] focus:outline-hidden focus:border-[#762F40]"
                        >
                          <option value="İstanbul">İstanbul</option>
                          <option value="Ankara">Ankara</option>
                          <option value="İzmir">İzmir</option>
                          <option value="Bursa">Bursa</option>
                          <option value="Antalya">Antalya</option>
                          <option value="Eskişehir">Eskişehir</option>
                          <option value="Muğla">Muğla</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="district"
                          className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                        >
                          {" "}
                          {t("İlçe *")}{" "}
                        </label>
                        <input
                          id="district"
                          name="district"
                          type="text"
                          value={formData.district}
                          onChange={handleChange}
                          onBlur={() => handleBlur("district")}
                          aria-invalid={!!(errors.district && touched.district)}
                          aria-describedby={
                            errors.district && touched.district
                              ? "district-error"
                              : undefined
                          }
                          placeholder={t("Örn: Şişli / Çankaya")}
                          className={`w-full bg-[#ECE6DD]/60 border rounded-xs px-3.5 py-2.5 text-sm text-[#302722] placeholder-[#302722]/40 focus:outline-hidden ${
                            errors.district && touched.district
                              ? "border-rose-600 focus:border-rose-600"
                              : "border-[#302722]/20 focus:border-[#762F40]"
                          }`}
                        />
                        {errors.district && touched.district && (
                          <p
                            id="district-error"
                            className="mt-1 text-xs text-rose-600 flex items-center gap-1"
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t(errors.district)}</span>
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="postalCode"
                          className="block text-xs font-semibold uppercase tracking-wider text-[#302722] mb-1.5"
                        >
                          {" "}
                          {t("Posta Kodu *")}{" "}
                        </label>
                        <input
                          id="postalCode"
                          name="postalCode"
                          type="text"
                          autoComplete="postal-code"
                          value={formData.postalCode}
                          onChange={handleChange}
                          onBlur={() => handleBlur("postalCode")}
                          aria-invalid={
                            !!(errors.postalCode && touched.postalCode)
                          }
                          aria-describedby={
                            errors.postalCode && touched.postalCode
                              ? "postalCode-error"
                              : undefined
                          }
                          placeholder="34365"
                          className={`w-full bg-[#ECE6DD]/60 border rounded-xs px-3.5 py-2.5 text-sm text-[#302722] placeholder-[#302722]/40 focus:outline-hidden ${
                            errors.postalCode && touched.postalCode
                              ? "border-rose-600 focus:border-rose-600"
                              : "border-[#302722]/20 focus:border-[#762F40]"
                          }`}
                        />
                        {errors.postalCode && touched.postalCode && (
                          <p
                            id="postalCode-error"
                            className="mt-1 text-xs text-rose-600 flex items-center gap-1"
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{t(errors.postalCode)}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 3: Payment Method (Mock & Simulated) */}
                <div className="pt-4 border-t border-[#302722]/10">
                  <div className="flex items-center gap-2 mb-4 pb-2 border-b border-[#302722]/10">
                    <span className="w-5 h-5 rounded-full bg-[#302722] text-[#F6F2EB] text-[10px] font-mono flex items-center justify-center font-bold">
                      3
                    </span>
                    <h2 className="font-serif text-lg sm:text-xl text-[#302722]">
                      {" "}
                      {t("Ödeme Yöntemi Seçimi")}{" "}
                    </h2>
                  </div>

                  <div className="space-y-3">
                    {/* Card Simulation Option */}
                    <label
                      className={`flex items-start gap-3 p-4 border rounded-xs cursor-pointer transition-all ${
                        formData.paymentMethod === "card_demo"
                          ? "bg-[#EADBD5]/30 border-[#762F40] shadow-xs"
                          : "bg-[#ECE6DD]/40 border-[#302722]/15 hover:border-[#302722]/30"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="card_demo"
                        checked={formData.paymentMethod === "card_demo"}
                        onChange={handleChange}
                        className="mt-1 text-[#762F40] focus:ring-[#762F40]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-[#302722]">
                            {" "}
                            {t("Kredi / Banka Kartı (Simülasyon Modu)")}{" "}
                          </span>
                          <CreditCard className="w-4 h-4 text-[#762F40]" />
                        </div>
                        <p className="text-xs text-[#302722]/70 mt-1 leading-relaxed">
                          {" "}
                          {t(
                            'Kart bilgisi girmeniz gerekmez. "Siparişi Onayla" butonuna bastığınızda ödeme başarılı olarak simüle edilir.',
                          )}{" "}
                        </p>
                      </div>
                    </label>

                    {/* Cash on Delivery Option */}
                    <label
                      className={`flex items-start gap-3 p-4 border rounded-xs cursor-pointer transition-all ${
                        formData.paymentMethod === "cash_on_delivery"
                          ? "bg-[#EADBD5]/30 border-[#762F40] shadow-xs"
                          : "bg-[#ECE6DD]/40 border-[#302722]/15 hover:border-[#302722]/30"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="cash_on_delivery"
                        checked={formData.paymentMethod === "cash_on_delivery"}
                        onChange={handleChange}
                        className="mt-1 text-[#762F40] focus:ring-[#762F40]"
                      />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm text-[#302722]">
                            {" "}
                            {t("Kapıda Ödeme (Nakit veya POS ile)")}{" "}
                          </span>
                          <Truck className="w-4 h-4 text-[#762F40]" />
                        </div>
                        <p className="text-xs text-[#302722]/70 mt-1 leading-relaxed">
                          {" "}
                          {t(
                            "Kapıda ödeme yalnızca demo olarak kaydedilir; gerçek teslimat yapılmaz.",
                          )}{" "}
                        </p>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Order Notes (Optional) */}
                <div className="pt-2">
                  <label
                    htmlFor="orderNotes"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#302722]/70 mb-1.5"
                  >
                    {" "}
                    {t("Kuryeye Sipariş Notu (İsteğe Bağlı)")}{" "}
                  </label>
                  <input
                    id="orderNotes"
                    name="orderNotes"
                    type="text"
                    value={formData.orderNotes}
                    onChange={handleChange}
                    placeholder={t("Örn: Zili çalmayınız, kapıya bırakınız.")}
                    className="w-full bg-[#ECE6DD]/60 border border-[#302722]/15 rounded-xs px-3.5 py-2 text-xs text-[#302722] placeholder-[#302722]/40 focus:outline-hidden focus:border-[#762F40]"
                  />
                </div>

                {/* Submit CTA */}
                <div className="pt-4">
                  <button
                    type="submit"
                    disabled={isSubmitting || cartItems.length === 0}
                    className="w-full py-4 px-6 bg-[#762F40] text-[#F6F2EB] font-semibold text-sm uppercase tracking-wider rounded-xs hover:bg-[#5C2331] transition-colors flex items-center justify-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t("Siparişiniz Doğrulanıyor...")}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {t("Siparişi Onayla ·")} {formatPrice(totalInKurus)}
                        </span>
                      </>
                    )}
                  </button>
                  <p className="mt-2 text-center text-[11px] text-[#302722]/60">
                    {" "}
                    {t(
                      "Bu işlem yalnızca demo sipariş kaydı oluşturur. Gerçek satış sözleşmesi veya tahsilat oluşturmaz.",
                    )}{" "}
                  </p>
                  <a
                    href="/prototype-information"
                    target="_blank"
                    rel="noreferrer"
                    className="block mt-3 text-center underline text-xs"
                  >
                    {t("Prototip ve veri bilgileri")}
                  </a>
                </div>
              </fieldset>
            </form>
          </div>

          {/* Order Summary Sidebar (5 cols) */}
          <div className="lg:col-span-5 bg-[#F6F2EB] border border-[#302722]/10 rounded-xs p-6 shadow-xs sticky top-24">
            <div className="flex items-center justify-between pb-4 border-b border-[#302722]/10 mb-4">
              <h3 className="font-serif text-xl text-[#302722]">
                {t("Sipariş Özeti")}
              </h3>
              <span className="text-xs font-mono text-[#302722]/60">
                {cartItems.length} {t("Kalem")}{" "}
              </span>
            </div>

            {/* Itemized List */}
            <div className="divide-y divide-[#302722]/10 max-h-72 overflow-y-auto pr-1 mb-6">
              {cartItems.map((item) => (
                <div
                  key={`${item.product.id}-${item.selectedColor}`}
                  className="py-3 flex items-center gap-3"
                >
                  <div className="w-14 h-14 rounded-xs overflow-hidden bg-[#ECE6DD] shrink-0 border border-[#302722]/10">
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
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-medium text-[#302722] truncate">
                      {t(item.product.name)}
                    </h4>
                    <span className="text-[11px] text-[#302722]/60 block">
                      {" "}
                      {t("Renk:")} {t(item.selectedColor)} {t("· Adet:")}{" "}
                      {item.quantity}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-medium text-[#302722] tabular-nums">
                    {formatPrice(item.product.priceInKurus * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Cost Breakdown */}
            <div className="space-y-2 pt-4 border-t border-[#302722]/10 text-xs text-[#302722]/80">
              <div className="flex justify-between">
                <span>{t("Ara Toplam")}</span>
                <span className="font-mono tabular-nums">
                  {formatPrice(subtotalInKurus)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{t("Kargo Teslimatı")}</span>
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
              <div className="flex justify-between text-base font-semibold text-[#302722] pt-3 border-t border-[#302722]/10">
                <span className="font-serif">{t("Ödenecek Tutar")}</span>
                <span className="font-mono text-xl text-[#762F40] tabular-nums">
                  {formatPrice(totalInKurus)}
                </span>
              </div>
            </div>

            {/* Ticket Graphic Motif on Summary Card */}
            <div className="mt-6 pt-4 border-t border-dashed border-[#302722]/20 flex items-center justify-between text-[10px] font-mono text-[#302722]/60">
              <div className="flex items-center gap-1.5">
                <TicketSymbol size="sm" />
                <span>{t("Cozi Home SİPARİŞ ÖZETİ")}</span>
              </div>
              <span>{t("TRY · KDV DAHİL")}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
