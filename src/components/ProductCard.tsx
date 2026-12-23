/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";
import { Product } from "../types.ts";
import { variantImage } from "../utils/productImages.ts";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import { ShoppingBag, Sparkles, RefreshCw } from "lucide-react";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product, colorName?: string) => void;
  onQuickAdd?: (product: Product, colorName: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelect,
  onQuickAdd,
}) => {
  const { t, formatPrice } = useI18n();
  const [selectedColor, setSelectedColor] = useState(
    product.colors[0]?.name || "",
  );
  const [hoveredSwatchColor, setHoveredSwatchColor] = useState<string | null>(
    null,
  );

  // Find the primary color object
  const primaryColorObj =
    product.colors.find((c) => c.name === selectedColor) || product.colors[0];

  // Active color to display
  const activeColorObj = hoveredSwatchColor
    ? product.colors.find((c) => c.name === hoveredSwatchColor) ||
      primaryColorObj
    : primaryColorObj;

  // Determine swap image
  const baseImage = variantImage(product, primaryColorObj);
  const swapImage = hoveredSwatchColor
    ? variantImage(product, activeColorObj)
    : baseImage;

  // Whether we are currently showing a swapped variation
  const isSwapped = !!hoveredSwatchColor;
  const displayedColorName = activeColorObj?.name || selectedColor;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onQuickAdd && primaryColorObj?.inStock) {
      onQuickAdd(product, selectedColor);
    }
  };

  return (
    <div
      onClick={() => onSelect(product, selectedColor)}
      onMouseLeave={() => {
        setHoveredSwatchColor(null);
      }}
      className="group flex flex-col cursor-pointer select-none text-left"
    >
      {/* Image Container with Consistent 4:3 Aspect Ratio and Smooth Hover-Swap Effect */}
      <div className="relative aspect-4/3 w-full overflow-hidden bg-[#ECE6DD] rounded-xs border border-[#302722]/8 transition-all duration-300 group-hover:border-[#302722]/20 group-hover:shadow-sm">
        {/* Base Primary Image */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ease-out ${
            isSwapped ? "opacity-0" : "opacity-100"
          }`}
        >
          <ImageWithFallback
            src={baseImage}
            alt={`${t(product.name)} - ${t(selectedColor)}`}
            fallbackTitle={t(
              baseImage ? product.name : "Bu renk için görsel henüz eklenmedi.",
            )}
            categoryLabel={t(product.categoryLabel)}
            containerClassName="w-full h-full"
            className="transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </div>

        {/* Hover-Swap Alternate Variation Image */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ease-out pointer-events-none ${
            isSwapped ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden={!isSwapped}
        >
          <ImageWithFallback
            src={swapImage}
            alt={`${t(product.name)} - ${t(displayedColorName)}`}
            fallbackTitle={`${t(product.name)} (${t(displayedColorName)})`}
            categoryLabel={t(product.categoryLabel)}
            containerClassName="w-full h-full"
            className="transition-transform duration-700 ease-out scale-105"
          />
        </div>

        {/* Brand Badge with Subtle Ticket Notched Detail */}
        {product.badge && (
          <div className="absolute top-3 left-3 bg-[#762F40] text-[#F6F2EB] text-[11px] font-semibold tracking-wider uppercase px-2.5 py-0.5 rounded-[2px] shadow-xs flex items-center gap-1.5 z-10">
            <span className="w-1 h-1 rounded-full bg-[#F6F2EB]/60" />
            <span>{t(product.badge)}</span>
          </div>
        )}

        {/* Dynamic Hover-Swap Visual Indicator Badge */}
        {product.colors.length > 1 && (
          <div
            className={`absolute bottom-3 left-3 z-10 transition-all duration-300 flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#F6F2EB]/95 backdrop-blur-xs border border-[#302722]/15 shadow-xs text-[11px] font-mono ${
              isSwapped
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-2 pointer-events-none"
            }`}
          >
            <span
              className="w-2 h-2 rounded-full border border-black/20"
              style={{ backgroundColor: activeColorObj?.hex }}
            />
            <span className="font-sans font-medium text-[#302722] truncate max-w-[120px]">
              {t(displayedColorName)}
            </span>
            <span className="text-[11px] uppercase tracking-wider text-[#762F40] font-bold">
              {" "}
              {t("Önizleme")}{" "}
            </span>
          </div>
        )}

        {/* Quick Add Floating Button on Desktop Hover */}
        {onQuickAdd && (
          <button
            onClick={handleQuickAdd}
            disabled={!primaryColorObj?.inStock}
            className="absolute bottom-3 right-3 z-10 hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#302722] text-[#F6F2EB] text-xs font-medium rounded-xs shadow-md opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hover:bg-[#762F40] cursor-pointer"
            aria-label={t("{product} ({color}) ürününü sepete hızlı ekle", {
              product: t(product.name),
              color: t(selectedColor),
            })}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {t(
                primaryColorObj?.inStock ? "Sepete Ekle" : "Stokta Bulunmuyor",
              )}
            </span>
          </button>
        )}
      </div>

      {/* Product Information */}
      <div className="pt-3 pb-1 flex flex-col flex-1">
        {/* Category Unboxed Metadata with Dot Separator */}
        <div className="flex items-center gap-2 text-[11px] font-medium tracking-wider uppercase text-[#302722]/75 mb-1">
          <span>{t(product.categoryLabel)}</span>
          {product.isCurated && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#762F40]">{t("Öneri")}</span>
            </>
          )}
        </div>

        {/* Product Title */}
        <h3 className="font-sans font-medium text-sm sm:text-base text-[#302722] group-hover:text-[#762F40] transition-colors line-clamp-1">
          <button
            type="button"
            className="text-left cursor-pointer"
            onClick={(event) => {
              event.stopPropagation();
              onSelect(product, selectedColor);
            }}
          >
            {t(product.name)}
          </button>
        </h3>

        {/* Price & Interactive Color Swatches */}
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2">
          {/* Price with Tabular Numerals */}
          <div className="flex items-baseline gap-2">
            <span className="font-mono font-medium text-sm sm:text-base text-[#302722] tabular-nums">
              {formatPrice(product.priceInKurus)}
            </span>
            {product.originalPriceInKurus && (
              <span className="font-mono text-xs text-[#302722]/75 line-through tabular-nums">
                {formatPrice(product.originalPriceInKurus)}
              </span>
            )}
          </div>

          {/* Color Swatches with Hover and Click Swap */}
          {product.colors.length > 1 && (
            <div
              className="flex flex-wrap items-center -mx-2.5 sm:mx-0 sm:-mr-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              {product.colors.map((color) => {
                const isSelected = selectedColor === color.name;
                const isPreviewed = activeColorObj?.name === color.name;

                return (
                  <button
                    key={color.name}
                    onClick={() => {
                      setSelectedColor(color.name);
                      setHoveredSwatchColor(null);
                    }}
                    onMouseEnter={() => setHoveredSwatchColor(color.name)}
                    onMouseLeave={() => setHoveredSwatchColor(null)}
                    className="min-h-11 min-w-11 flex items-center justify-center cursor-pointer"
                    title={t(
                      "{color}{status} — Renk varyasyonunu görmek için tıkla",
                      {
                        color: t(color.name),
                        status: color.inStock ? "" : t(" (Tükendi)"),
                      },
                    )}
                    aria-label={t(color.name)}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full border transition-all ${
                        isPreviewed || isSelected
                          ? "border-[#762F40] ring-1 ring-[#762F40] ring-offset-2 ring-offset-[#F6F2EB]"
                          : "border-black/20"
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
