/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React from "react";
import { CategorySlug } from "../types.ts";
import { useCatalog } from "../CatalogProvider.tsx";
import { ArrowUpRight } from "lucide-react";
import { ImageWithFallback } from "./ImageWithFallback.tsx";

interface CategoryNavProps {
  onSelectCategory: (category: CategorySlug) => void;
}

export const CategoryNav: React.FC<CategoryNavProps> = ({
  onSelectCategory,
}) => {
  const { t } = useI18n();
  const {
    data: { categories, products },
  } = useCatalog();
  const CATEGORY_ITEMS = categories.filter(
    (category) => category.slug !== "all",
  );
  return (
    <section id="kategoriler" className="py-12 sm:py-16 bg-[#F6F2EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 pb-4 border-b border-[#302722]/10 gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40] block mb-1">
              {" "}
              {t("Kategoriler")}{" "}
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#302722]">
              {" "}
              {t("Kategorilere Göre Keşfedin")}{" "}
            </h2>
          </div>
          <button
            onClick={() => onSelectCategory("all")}
            className="text-xs uppercase tracking-wider font-semibold text-[#302722] hover:text-[#762F40] transition-colors flex items-center gap-1.5 min-h-11 self-start sm:self-auto cursor-pointer"
          >
            <span>{t("Tümünü Gör ({count})", { count: products.length })}</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6">
          {CATEGORY_ITEMS.map((cat) => (
            <button
              key={cat.slug}
              onClick={() => onSelectCategory(cat.slug)}
              className="group flex flex-col text-left cursor-pointer max-md:[&:last-child:nth-child(odd)]:col-span-2 focus-visible:outline-2 focus-visible:outline-[#762F40] rounded-xs"
            >
              {/* Image Container with 4:3 Aspect Ratio */}
              <div className="relative aspect-4/3 w-full overflow-hidden rounded-xs bg-[#ECE6DD] border border-[#302722]/8 mb-3">
                <ImageWithFallback
                  src={cat.image}
                  alt={t(cat.name)}
                  fallbackTitle={t(cat.name)}
                  containerClassName="w-full h-full"
                  className="transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors duration-300" />

              </div>

              {/* Text Info */}
              <div className="flex items-center justify-between">
                <h3 className="font-sans font-semibold text-sm sm:text-base text-[#302722] group-hover:text-[#762F40] transition-colors">
                  {t(cat.name)}
                </h3>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#302722]/75 group-hover:text-[#762F40] transition-colors" />
              </div>
              <p className="text-[13px] leading-snug text-[#302722]/80 line-clamp-2 mt-1">
                {t(cat.description)}
              </p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
