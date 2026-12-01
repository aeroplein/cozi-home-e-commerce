/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React from "react";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import { Product } from "../types.ts";
import { TicketSymbol } from "./TicketLogo.tsx";

interface EditorialFeatureProps {
  product: Product;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export const EditorialFeature: React.FC<EditorialFeatureProps> = ({
  product,
  onSelectProduct,
  onAddToCart,
}) => {
  const { t, formatPrice } = useI18n();
  return (
    <section className="py-16 sm:py-20 bg-[#EADBD5]/30 border-y border-[#302722]/10 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          {/* Editorial Image with Ticket Notch Border */}
          <div className="lg:col-span-7 relative">
            <div className="relative aspect-4/3 rounded-xs overflow-hidden shadow-md border border-[#302722]/10 bg-[#ECE6DD]">
              <ImageWithFallback
                src={product.images.lifestyle || product.images.primary}
                alt={t("Sofrada Bir Araya")}
                fallbackTitle={t("Sofrada Bir Araya")}
                categoryLabel={t("Editoryal Seçki")}
                containerClassName="w-full h-full"
              />

              {/* Ticket emblem overlay */}
              <div className="absolute bottom-4 right-4 bg-[#F6F2EB]/95 px-3 py-1.5 rounded-xs border border-[#302722]/10 flex items-center gap-2">
                <TicketSymbol size="sm" />
                <span className="text-[10px] font-mono tracking-widest text-[#302722]/70 uppercase">
                  {" "}
                  {t("Cozi Home · Sofra Seçkisi")}{" "}
                </span>
              </div>
            </div>
          </div>

          {/* Editorial Narrative & Shop Card */}
          <div className="lg:col-span-5 flex flex-col justify-center text-left">
            <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40] mb-2 block">
              {" "}
              {t("Haftanın Hikayesi")}{" "}
            </span>

            <h2 className="font-serif text-3xl sm:text-4xl text-[#302722] leading-tight mb-4">
              {" "}
              {t("Sade bir sofra, güzel bir buluşma.")}{" "}
            </h2>

            <p className="text-[#302722]/80 text-sm sm:text-base leading-relaxed mb-6 font-light">
              {" "}
              {t(
                'Doğal ketenin hafif dokusu, sevdiğin seramikler ve uzun sohbetler. Birkaç küçük dokunuşla her günün sofrasını özel hissettir.',
              )}{" "}
            </p>

            {/* Featured Product Compact Bar */}
            <div className="bg-[#F6F2EB] p-4 rounded-xs border border-[#302722]/10 shadow-xs flex items-center justify-between gap-4">
              <div
                onClick={() => onSelectProduct(product)}
                className="flex items-center gap-3 cursor-pointer group flex-1 min-w-0"
              >
                <div className="w-14 h-14 rounded-xs overflow-hidden bg-[#ECE6DD] shrink-0 border border-[#302722]/5">
                  <ImageWithFallback
                    src={product.images.primary}
                    alt={t(product.name)}
                    fallbackTitle={t(product.name)}
                    containerClassName="w-full h-full"
                  />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#302722] group-hover:text-[#762F40] transition-colors truncate">
                    {t(product.name)}
                  </h4>
                  <span className="font-mono text-xs font-semibold text-[#762F40]">
                    {formatPrice(product.priceInKurus)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => onAddToCart(product)}
                  className="p-2.5 bg-[#762F40] text-[#F6F2EB] hover:bg-[#5C2331] rounded-xs transition-colors cursor-pointer"
                  title={t("Sepete Ekle")}
                  aria-label={t("Sepete Ekle")}
                >
                  <ShoppingBag className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onSelectProduct(product)}
                  className="p-2.5 border border-[#302722]/20 hover:border-[#302722]/60 rounded-xs transition-colors text-[#302722] cursor-pointer"
                  title={t("Ürünü İncele")}
                  aria-label={t("Ürünü İncele")}
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
