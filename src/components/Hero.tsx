/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { ImageWithFallback } from "./ImageWithFallback.tsx";
import { TicketSymbol } from "./TicketLogo.tsx";
import type { Product } from "../types.ts";

interface HeroProps {
  product?: Product;
  onProductClick: (product: Product) => void;
  onExploreClick: () => void;
  onStoryClick: () => void;
}

export const Hero: React.FC<HeroProps> = ({
  product,
  onProductClick,
  onExploreClick,
  onStoryClick,
}) => {
  const { t } = useI18n();
  return (
    <section className="relative overflow-hidden pt-6 pb-12 md:py-16 border-b border-[#302722]/10 bg-[#F6F2EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Editorial Headline & Copy */}
          <div className="lg:col-span-5 flex flex-col justify-center text-left">
            {/* Ticket Notched Collection Label */}
            <div className="inline-flex items-center gap-2 mb-4 self-start">
              <TicketSymbol size="sm" />
              <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40]">
                {" "}
                {t("2026 Güz & Kış Seçkisi")}{" "}
              </span>
            </div>

            {/* Main Editorial Headline */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#302722] leading-[1.08] tracking-tight text-balance">
              {" "}
              {t("Küçük dokunuşlar, sıcacık bir ev.")}{" "}
            </h1>

            {/* Descriptive Prose */}
            <p className="mt-4 sm:mt-6 text-[#302722]/80 text-base sm:text-lg leading-relaxed max-w-xl font-light">
              {" "}
              {t(
                "Sevdiğin kupada bir kahve, masanda doğal keten, akşamına eşlik eden bir mum. Evde iyi hissettiren sade ve güzel parçalar.",
              )}{" "}
            </p>

            {/* CTA Group */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={onExploreClick}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#762F40] text-[#F6F2EB] text-sm font-semibold tracking-wide rounded-xs hover:bg-[#5C2331] transition-colors shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-[#302722]"
              >
                <span>{t("Koleksiyonu Keşfet")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onStoryClick}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 border border-[#302722]/20 text-[#302722] text-sm font-medium rounded-xs hover:border-[#302722]/50 hover:bg-[#EADBD5]/40 transition-colors cursor-pointer"
              >
                <span>{t("Haftanın Seçkisi")}</span>
              </button>
            </div>

            {/* Quick trust highlights with dot separator */}
            <div className="mt-10 pt-6 border-t border-[#302722]/10 flex items-center gap-3 text-xs text-[#302722]/70 font-medium">
              <span>{t("Doğal Dokular")}</span>
              <span aria-hidden="true">·</span>
              <span>{t("Prototip Koleksiyon")}</span>
              <span aria-hidden="true">·</span>
              <span>{t("Özenli Paketleme")}</span>
            </div>
          </div>

          {/* Right Column: Hero Visual with Overlapping Detail */}
          <div className="lg:col-span-7 relative">
            <div className="relative aspect-16/10 sm:aspect-16/11 w-full rounded-xs overflow-hidden shadow-lg border border-[#302722]/10">
              <ImageWithFallback
                src={product?.images.primary || ""}
                alt={t("Cozi Home Ev Koleksiyonu")}
                fallbackTitle="Cozi Home 2026 Koleksiyonu"
                containerClassName="w-full h-full"
                className="object-cover"
              />

              {/* Gradient scrim for depth */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#302722]/40 via-transparent to-transparent pointer-events-none" />

              {/* Editorial Caption Tag in the image bottom corner */}
              <div className="absolute bottom-4 left-4 right-4 sm:right-auto bg-[#F6F2EB]/95 backdrop-blur-xs p-3.5 rounded-xs border border-[#302722]/10 shadow-sm flex items-center justify-between sm:justify-start gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-[#762F40] font-semibold block">
                    {" "}
                    {t("Öne Çıkan Parça")}{" "}
                  </span>
                  <span className="font-serif text-sm font-medium text-[#302722]">
                    {product ? t(product.name) : t("Cozi Home Seçkisi")}
                  </span>
                </div>
                <button
                  onClick={() =>
                    product ? onProductClick(product) : onExploreClick()
                  }
                  className="p-1.5 rounded-full bg-[#302722] text-[#F6F2EB] hover:bg-[#762F40] transition-colors"
                  aria-label={t("Detayı incele")}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Floating decorative perforated ticket watermark preview */}
            <div className="hidden sm:flex absolute -bottom-6 -right-6 bg-[#EADBD5] border border-[#302722]/15 p-4 rounded-xs shadow-md max-w-xs flex-col text-left">
              <div className="flex items-center justify-between text-[10px] font-mono tracking-wider text-[#302722]/60 uppercase mb-1">
                <span>{t("COZI HOME · EVDE GÜZEL")}</span>
                <span>{t("İSTANBUL")}</span>
              </div>
              <p className="font-serif text-xs text-[#302722] italic">
                {" "}
                {t('"Evi ev yapan küçük şeyler."')}{" "}
              </p>
            </div>
          </div>
        </div>

        {/* Desktop Viewport Hint to the Next Section */}
        <div className="hidden md:flex justify-center mt-8">
          <a
            href="#kategoriler"
            className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#302722]/50 hover:text-[#762F40] transition-colors py-2"
          >
            <span>{t("Kategorileri Keşfet")}</span>
            <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
          </a>
        </div>
      </div>
    </section>
  );
};
