/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";
import { Product } from "../types.ts";
import { variantImage } from "../utils/productImages.ts";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import { FREE_SHIPPING_THRESHOLD_KURUS } from "../../shared/shipping.mjs";
import { TicketSymbol } from "./TicketLogo.tsx";
import { ProductCard } from "./ProductCard.tsx";
import {
  Truck,
  RotateCcw,
  ShieldCheck,
  Check,
  Minus,
  Plus,
  ArrowLeft,
  ShoppingBag,
  Clock,
  Layers,
} from "lucide-react";

interface ProductDetailProps {
  product: Product;
  initialColor?: string;
  allProducts: Product[];
  onBack: () => void;
  onAddToCart: (product: Product, colorName: string, quantity: number) => void;
  onSelectRelated: (product: Product, colorName?: string) => void;
}

export const ProductDetail: React.FC<ProductDetailProps> = ({
  product,
  initialColor,
  allProducts,
  onBack,
  onAddToCart,
  onSelectRelated,
}) => {
  const { t, formatPrice } = useI18n();
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState(
    product.colors.find((c) => c.name === initialColor)?.name ||
      product.colors.find((c) => c.inStock)?.name ||
      product.colors[0]?.name ||
      "",
  );
  const [quantity, setQuantity] = useState(1);
  const [addedToast, setAddedToast] = useState(false);

  const activeColorObj = product.colors.find((c) => c.name === selectedColor);
  const isSelectedColorAvailable = !!activeColorObj?.inStock;

  const selectedImage = variantImage(product, activeColorObj);
  const galleryImages = [
    { id: "primary", url: selectedImage, label: t("Stüdyo Görünümü") },
    ...(product.colors.length <= 1
      ? [
          {
            id: "secondary",
            url: product.images.secondary,
            label: t("Detay & Açı"),
          },
          {
            id: "lifestyle",
            url: product.images.lifestyle || "",
            label: t("Kullanım Ölçeği"),
          },
        ].filter(
          (image, index, images) =>
            image.url &&
            image.url !== selectedImage &&
            images.findIndex((other) => other.url === image.url) === index,
        )
      : []),
  ];
  const currentDisplayImage =
    galleryImages[activeImageIndex]?.url || selectedImage;

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    setQuantity(1);
    setActiveImageIndex(0);
  };

  const handleAdd = () => {
    if (!isSelectedColorAvailable) return;
    onAddToCart(product, selectedColor, quantity);
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 2500);
  };

  // Related products from same category or curated
  const relatedProducts = allProducts
    .filter(
      (p) =>
        p.id !== product.id && (p.category === product.category || p.isCurated),
    )
    .slice(0, 4);

  return (
    <div className="py-6 sm:py-10 bg-[#F6F2EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb / Back button */}
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#302722]/70 hover:text-[#762F40] transition-colors min-h-11 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t("Kataloga Dön")}</span>
          </button>

        </div>

        {/* Main PDP Grid: Gallery Left + Sticky Purchase Module Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
          {/* Gallery Column (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Primary Main Image Frame */}
            <div className="relative aspect-4/3 w-full rounded-xs overflow-hidden bg-[#ECE6DD] border border-[#302722]/10 shadow-xs">
              <ImageWithFallback
                src={currentDisplayImage}
                alt={[t(product.name), t(selectedColor)].join(" — ")}
                fallbackTitle={t(
                  currentDisplayImage
                    ? product.name
                    : "Bu renk için görsel henüz eklenmedi.",
                )}
                categoryLabel={t(product.categoryLabel)}
                containerClassName="w-full h-full"
                className="object-cover"
                loading="eager"
                fetchPriority="high"
                sizes="(min-width: 1024px) 58vw, 100vw"
              />

              {/* Badge Tag */}
              {product.badge && (
                <div className="absolute top-4 left-4 bg-[#762F40] text-[#F6F2EB] text-[11px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-[2px] shadow-xs flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F6F2EB]/60" />
                  <span>{t(product.badge)}</span>
                </div>
              )}

              {/* In-scale indicator label */}
              {galleryImages[activeImageIndex]?.id === "lifestyle" && (
                <div className="absolute bottom-4 right-4 bg-[#F6F2EB]/95 px-3 py-1 rounded-xs text-[11px] font-mono tracking-wider text-[#302722]/80 border border-[#302722]/10 shadow-xs">
                  {" "}
                  {t("EVDE GÖRÜNÜM")}{" "}
                </div>
              )}
            </div>

            {/* Thumbnails Row */}
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={img.id}
                  onClick={() => {
                    setActiveImageIndex(idx);
                  }}
                  className={`relative w-20 sm:w-24 aspect-4/3 rounded-xs overflow-hidden bg-[#ECE6DD] border-2 transition-all cursor-pointer shrink-0 ${
                    activeImageIndex === idx
                      ? "border-[#762F40] shadow-sm"
                      : "border-[#302722]/15 hover:border-[#302722]/40 opacity-70 hover:opacity-100"
                  }`}
                  aria-label={t(img.label)}
                >
                  <ImageWithFallback
                    src={img.url}
                    alt={`${t(product.name)} - ${img.label}`}
                    fallbackTitle={t(img.label)}
                    containerClassName="w-full h-full"
                    sizes="96px"
                  />
                  {img.id === "lifestyle" && (
                    <span className="absolute bottom-0 inset-x-0 bg-[#302722]/80 text-[#F6F2EB] text-[11px] text-center py-0.5 font-mono">
                      {" "}
                      {t("Ölçek")}{" "}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {/* Scale & Dimensions Information Callout */}
            <div className="bg-[#ECE6DD]/40 border border-[#302722]/10 rounded-xs p-4 text-xs space-y-2 mt-6">
              <div className="flex items-center gap-2 text-[#302722] font-semibold uppercase tracking-wider text-[11px]">
                <Layers className="w-3.5 h-3.5 text-[#762F40]" />
                <span>{t("Boyut ve Malzeme Detayları")}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#302722]/80">
                <div>
                  <span className="font-medium text-[#302722]">
                    {t("Ölçüler:")}
                  </span>{" "}
                  {t(product.details.dimensions)}
                </div>
                <div>
                  <span className="font-medium text-[#302722]">
                    {t("Menşei:")}
                  </span>{" "}
                  {t(product.details.origin)}
                </div>
                <div className="sm:col-span-2">
                  <span className="font-medium text-[#302722]">
                    {t("Materyal:")}
                  </span>{" "}
                  {t(product.details.material)}
                </div>
              </div>
            </div>
          </div>

          {/* Purchasing Module (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-start">
            {/* Category and Curator badge */}
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40] mb-2">
              <span>{t(product.categoryLabel)}</span>
              {product.isCurated && (
                <>
                  <span aria-hidden="true">·</span>
                  <TicketSymbol size="sm" />
                  <span>{t("Editörün Önerisi")}</span>
                </>
              )}
            </div>

            {/* Product Title */}
            <h1 className="font-serif text-3xl sm:text-4xl text-[#302722] leading-tight mb-3">
              {t(product.name)}
            </h1>

            {/* Price Row */}
            <div className="flex items-baseline gap-3 mb-6 pb-6 border-b border-[#302722]/10">
              <span className="font-mono text-2xl sm:text-3xl font-medium text-[#302722] tabular-nums">
                {formatPrice(product.priceInKurus)}
              </span>
              {product.originalPriceInKurus && (
                <span className="font-mono text-base text-[#302722]/75 line-through tabular-nums">
                  {formatPrice(product.originalPriceInKurus)}
                </span>
              )}
              <span className="text-xs text-[#302722]/75 ml-2">
                {" "}
                {t("KDV Dahil")}{" "}
              </span>
            </div>

            {/* Short Description */}
            <p className="text-sm sm:text-base text-[#302722]/80 leading-relaxed font-light mb-6">
              {t(product.description)}
            </p>

            {/* Variant Selector (Colors) */}
            {product.colors.length > 0 && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold tracking-wider uppercase text-[#302722]">
                    {" "}
                    {t("Renk Seçimi:")}{" "}
                    <span className="font-normal text-[#302722]/70">
                      {t(selectedColor)}
                    </span>
                  </span>
                  {!isSelectedColorAvailable && (
                    <span className="text-xs text-rose-700 font-medium">
                      {t("Bu renk geçici olarak tükendi")}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {product.colors.map((color) => {
                    const isSelected = selectedColor === color.name;
                    return (
                      <button
                        key={color.name}
                        onClick={() => handleSelectColor(color.name)}
                        className={`group relative w-11 h-11 flex items-center justify-center rounded-full border-2 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#762F40] scale-110 shadow-xs"
                            : "border-transparent hover:border-[#302722]/20"
                        }`}
                        title={t(color.name)}
                        aria-pressed={isSelected}
                        aria-label={t("Renk: {color}", {
                          color: t(color.name),
                        })}
                      >
                        <span
                          className="w-8 h-8 rounded-full block border border-black/15 shadow-inner"
                          style={{ backgroundColor: color.hex }}
                        />
                        {!color.inStock && (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="w-full h-0.5 bg-rose-600 rotate-45 transform" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper & Add to Cart Action */}
            <div className="space-y-3 mb-8">
              <div className="flex items-stretch gap-3">
                {/* Stepper */}
                <div className="inline-flex items-center border border-[#302722]/20 rounded-xs bg-[#ECE6DD]/40 px-2">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1 || !isSelectedColorAvailable}
                    className="min-h-11 min-w-11 inline-flex items-center justify-center text-[#302722] hover:text-[#762F40] disabled:opacity-30 cursor-pointer"
                    aria-label={t("Adet azalt")}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-medium text-[#302722] select-none">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(quantity + 1)}
                    disabled={
                      !isSelectedColorAvailable ||
                      quantity >=
                        Math.min(activeColorObj?.stockQuantity ?? 99, 99)
                    }
                    className="min-h-11 min-w-11 inline-flex items-center justify-center text-[#302722] hover:text-[#762F40] disabled:opacity-30 cursor-pointer"
                    aria-label={t("Adet artır")}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Primary Buy CTA */}
                <button
                  onClick={handleAdd}
                  disabled={!isSelectedColorAvailable}
                  className={`flex-1 py-3.5 px-6 rounded-xs font-semibold text-sm tracking-wide transition-all duration-200 flex items-center justify-center gap-2.5 shadow-sm cursor-pointer ${
                    isSelectedColorAvailable
                      ? "bg-[#762F40] text-[#F6F2EB] hover:bg-[#5C2331] active:scale-[0.99]"
                      : "bg-[#302722]/20 text-[#302722]/75 cursor-not-allowed"
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {isSelectedColorAvailable
                      ? `${t("Sepete Ekle")} · ${formatPrice(product.priceInKurus * quantity)}`
                      : t("Stokta Bulunmuyor")}
                  </span>
                </button>
              </div>

              {/* Toast Feedback */}
              {addedToast && (
                <div className="p-3 bg-emerald-900/10 border border-emerald-900/20 text-emerald-900 text-xs rounded-xs flex items-center gap-2 animate-in fade-in duration-200">
                  <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    <strong>{t(product.name)}</strong> ({t(selectedColor)}
                    {t(") sepete eklendi!")}{" "}
                  </span>
                </div>
              )}
            </div>

            {/* Delivery, Guarantee & Care Accordion */}
            <div className="border-t border-[#302722]/10 divide-y divide-[#302722]/10 text-xs">
              <div className="py-3.5 flex items-start gap-3">
                <Truck className="w-4 h-4 text-[#762F40] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-[#302722] mb-0.5">
                    {t("{amount} üzeri ücretsiz kargo", {
                      amount: formatPrice(FREE_SHIPPING_THRESHOLD_KURUS),
                    })}
                  </h4>
                  <p className="text-[#302722]/70 leading-relaxed">
                    {" "}
                    {t(
                      "Kargo tutarları ve teslimat tarihleri demo içindir. Gerçek gönderim yapılmaz.",
                    )}{" "}
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <RotateCcw className="w-4 h-4 text-[#762F40] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-[#302722] mb-0.5">
                    {t("Demo İade Bilgisi")}
                  </h4>
                  <p className="text-[#302722]/70 leading-relaxed">
                    {" "}
                    {t(
                      "Gerçek satış ve iade hizmeti sunulmaz. Canlı mağaza koşulları henüz belirlenmemiştir.",
                    )}{" "}
                  </p>
                </div>
              </div>

              <div className="py-3.5 flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#762F40] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-[#302722] mb-0.5">
                    {t("Ürün Bakımı")}
                  </h4>
                  <p className="text-[#302722]/70 leading-relaxed">
                    {" "}
                    {t("Ürününüzü uzun süre keyifle kullanmak için:")}{" "}
                    {t(product.details.care)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products Section ("Birlikte Düşünülenler") */}
        {relatedProducts.length > 0 && (
          <div className="mt-16 sm:mt-24 pt-10 border-t border-[#302722]/10">
            <div className="flex items-center justify-between mb-8">
              <div>
                <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40] block mb-1">
                  {" "}
                  {t("Tamamlayıcı Parçalar")}{" "}
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#302722]">
                  {" "}
                  {t("Birlikte Düşünülenler")}{" "}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {relatedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onSelect={onSelectRelated}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
