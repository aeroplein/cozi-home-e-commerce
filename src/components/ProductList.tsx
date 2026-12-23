/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState, useMemo, useEffect } from "react";
import { Product, CategorySlug } from "../types.ts";
import { ProductCard } from "./ProductCard.tsx";
import { useCatalog } from "../CatalogProvider.tsx";
import { matchesProductSearch } from "../i18n/search.ts";
import {
  Filter,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  RotateCcw,
  Search,
} from "lucide-react";

interface ProductListProps {
  products: Product[];
  initialCategory?: CategorySlug;
  initialSearchQuery?: string;
  onAddressChange: (
    category: CategorySlug,
    searchQuery: string,
    replace: boolean,
  ) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, colorName: string) => void;
}

type SortOption = "featured" | "newest" | "price_asc" | "price_desc";

export const ProductList: React.FC<ProductListProps> = ({
  products,
  initialCategory = "all",
  initialSearchQuery = "",
  onAddressChange,
  onSelectProduct,
  onQuickAdd,
}) => {
  const { t, language } = useI18n();
  const {
    data: { categories: CATEGORIES, translations },
  } = useCatalog();
  const [selectedCategory, setSelectedCategory] =
    useState<CategorySlug>(initialCategory);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [priceRange, setPriceRange] = useState<
    "all" | "under1k" | "1k_to_2.5k" | "2.5k_to_5k" | "over5k"
  >("all");
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [onlyCurated, setOnlyCurated] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("featured");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);
  useEffect(() => {
    setSearchQuery(initialSearchQuery);
  }, [initialSearchQuery]);

  // Filter & Sort Logic
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Category filter
        if (selectedCategory !== "all" && p.category !== selectedCategory)
          return false;

        // Search query
        if (searchQuery.trim()) {
          if (!matchesProductSearch(p, searchQuery, language, translations))
            return false;
        }

        // Price range (price stored in kurus)
        if (priceRange === "under1k" && p.priceInKurus >= 100000) return false;
        if (
          priceRange === "1k_to_2.5k" &&
          (p.priceInKurus < 100000 || p.priceInKurus > 250000)
        )
          return false;
        if (
          priceRange === "2.5k_to_5k" &&
          (p.priceInKurus < 250000 || p.priceInKurus > 500000)
        )
          return false;
        if (priceRange === "over5k" && p.priceInKurus <= 500000) return false;

        // In Stock
        if (onlyInStock && !p.inStock) return false;

        // Curated
        if (onlyCurated && !p.isCurated) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
        if (sortBy === "price_asc") return a.priceInKurus - b.priceInKurus;
        if (sortBy === "price_desc") return b.priceInKurus - a.priceInKurus;
        // featured default
        return (b.isCurated ? 1 : 0) - (a.isCurated ? 1 : 0);
      });
  }, [
    products,
    selectedCategory,
    searchQuery,
    priceRange,
    onlyInStock,
    onlyCurated,
    sortBy,
    language,
    translations,
  ]);

  const hasActiveFilters =
    selectedCategory !== "all" ||
    searchQuery.trim() !== "" ||
    priceRange !== "all" ||
    onlyInStock ||
    onlyCurated;

  // Category and search are part of the page address; typing replaces the entry.
  const selectCategory = (category: CategorySlug) => {
    setSelectedCategory(category);
    onAddressChange(category, searchQuery, false);
  };
  const changeSearch = (query: string) => {
    setSearchQuery(query);
    onAddressChange(selectedCategory, query, true);
  };

  const resetAllFilters = () => {
    onAddressChange("all", "", true);
    setSelectedCategory("all");
    setSearchQuery("");
    setPriceRange("all");
    setOnlyInStock(false);
    setOnlyCurated(false);
    setSortBy("featured");
  };

  const activeCategoryObj = CATEGORIES.find((c) => c.slug === selectedCategory);

  return (
    <div className="py-8 sm:py-12 bg-[#F6F2EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header & Page Title */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#302722]/10">
            <div>
              <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40] block mb-1">
                {" "}
                {t("Katalog")}{" "}
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#302722]">
                {t(activeCategoryObj?.name || t("Tüm Ürünler"))}
              </h1>
            </div>
            <span className="text-xs font-mono text-[#302722]/75">
              {filteredProducts.length} {t("parça listeleniyor")}{" "}
            </span>
          </div>

          {/* Description if present */}
          {activeCategoryObj?.description && selectedCategory !== "all" && (
            <p className="mt-2 text-xs sm:text-sm text-[#302722]/70 font-light">
              {t(activeCategoryObj.description)}
            </p>
          )}
        </div>

        {/* Controls Toolbar: Categories, Search, Filters, Sorting */}
        <div className="mb-6 space-y-4">
          {/* Top Row: Category Tabs (Horizontal Scroll on Mobile) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.slug}
                onClick={() => selectCategory(cat.slug)}
                className={`min-h-11 px-3.5 py-2 text-xs font-medium tracking-wide rounded-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                  selectedCategory === cat.slug
                    ? "bg-[#302722] text-[#F6F2EB] border-[#302722]"
                    : "bg-[#F6F2EB] text-[#302722]/80 border-[#302722]/15 hover:border-[#302722]/40"
                }`}
              >
                {t(cat.name)} ({cat.count})
              </button>
            ))}
          </div>

          {/* Middle Row: Search bar + Filter toggles + Sort select */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {/* Inline Search Bar */}
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <Search className="w-4 h-4 text-[#302722]/75 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => changeSearch(e.target.value)}
                placeholder={t("Ürünlerde ara...")}
                className="w-full bg-[#ECE6DD]/60 border border-[#302722]/15 rounded-xs pl-9 pr-8 py-2 text-xs text-[#302722] placeholder-[#302722]/40 focus:outline-hidden focus:border-[#762F40]"
              />
              {searchQuery && (
                <button
                  onClick={() => changeSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[#302722]/75 hover:text-[#302722]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Desktop Filters: Price range & quick toggles */}
            <div className="hidden lg:flex items-center gap-3">
              <select
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value as any)}
                className="bg-[#ECE6DD]/60 border border-[#302722]/15 rounded-xs px-3 py-2 text-xs text-[#302722] font-medium cursor-pointer focus:outline-hidden focus:border-[#762F40]"
                aria-label={t("Fiyat Aralığı")}
              >
                <option value="all">{t("Fiyat: Tümü")}</option>
                <option value="under1k">{t("1.000 ₺ altı")}</option>
                <option value="1k_to_2.5k">{t("1.000 ₺ – 2.500 ₺")}</option>
                <option value="2.5k_to_5k">{t("2.500 ₺ – 5.000 ₺")}</option>
                <option value="over5k">{t("5.000 ₺ üzeri")}</option>
              </select>

              <button
                onClick={() => setOnlyInStock(!onlyInStock)}
                className={`px-3 py-2 text-xs rounded-xs border transition-colors cursor-pointer ${
                  onlyInStock
                    ? "bg-[#762F40] text-[#F6F2EB] border-[#762F40]"
                    : "bg-[#ECE6DD]/40 text-[#302722]/80 border-[#302722]/15 hover:border-[#302722]/40"
                }`}
              >
                {" "}
                {t("Sadece Stoktakiler")}{" "}
              </button>

              <button
                onClick={() => setOnlyCurated(!onlyCurated)}
                className={`px-3 py-2 text-xs rounded-xs border transition-colors cursor-pointer ${
                  onlyCurated
                    ? "bg-[#762F40] text-[#F6F2EB] border-[#762F40]"
                    : "bg-[#ECE6DD]/40 text-[#302722]/80 border-[#302722]/15 hover:border-[#302722]/40"
                }`}
              >
                {" "}
                {t("Editörün Önerileri")}{" "}
              </button>
            </div>

            {/* Sort & Mobile Filter Drawer Trigger */}
            <div className="flex items-center gap-2">
              {/* Mobile Filter Button */}
              <button
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden flex items-center gap-1.5 px-3 py-2 border border-[#302722]/20 rounded-xs bg-[#ECE6DD]/60 text-xs font-medium text-[#302722]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {t("Filtrele")} {hasActiveFilters ? t("(Aktif)") : ""}
                </span>
              </button>

              {/* Sort Dropdown */}
              <div className="flex items-center gap-1.5 bg-[#ECE6DD]/60 border border-[#302722]/15 rounded-xs px-2.5 py-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#302722]/75" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent text-xs text-[#302722] font-medium cursor-pointer focus:outline-hidden"
                  aria-label={t("Ürünleri Sırala")}
                >
                  <option value="featured">
                    {t("Öne Çıkanlar")}
                  </option>
                  <option value="newest">{t("En Yeniler")}</option>
                  <option value="price_asc">
                    {t("Fiyat: Düşükten Yükseğe")}
                  </option>
                  <option value="price_desc">
                    {t("Fiyat: Yüksekten Düşüğe")}
                  </option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Filter Indicators Bar */}
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
              <span className="text-[#302722]/75 font-medium">
                {t("Aktif Filtreler:")}
              </span>

              {selectedCategory !== "all" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ECE6DD] border border-[#302722]/15 rounded-xs text-[#302722]">
                  <span>{t(activeCategoryObj?.name)}</span>
                  <button
                    onClick={() => selectCategory("all")}
                    aria-label={t("Kategoriyi kaldır")}
                  >
                    <X className="w-3 h-3 hover:text-[#762F40]" />
                  </button>
                </span>
              )}

              {searchQuery && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ECE6DD] border border-[#302722]/15 rounded-xs text-[#302722]">
                  <span>
                    {t('Arama: "')}
                    {searchQuery}"
                  </span>
                  <button
                    onClick={() => changeSearch("")}
                    aria-label={t("Aramayı kaldır")}
                  >
                    <X className="w-3 h-3 hover:text-[#762F40]" />
                  </button>
                </span>
              )}

              {priceRange !== "all" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ECE6DD] border border-[#302722]/15 rounded-xs text-[#302722]">
                  <span>
                    {priceRange === "under1k" && t("1.000 ₺ altı")}
                    {priceRange === "1k_to_2.5k" && t("1.000 ₺ – 2.500 ₺")}
                    {priceRange === "2.5k_to_5k" && t("2.500 ₺ – 5.000 ₺")}
                    {priceRange === "over5k" && t("5.000 ₺ üzeri")}
                  </span>
                  <button
                    onClick={() => setPriceRange("all")}
                    aria-label={t("Fiyat filtresini kaldır")}
                  >
                    <X className="w-3 h-3 hover:text-[#762F40]" />
                  </button>
                </span>
              )}

              {onlyInStock && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ECE6DD] border border-[#302722]/15 rounded-xs text-[#302722]">
                  <span>{t("Stoktakiler")}</span>
                  <button
                    onClick={() => setOnlyInStock(false)}
                    aria-label={t("Stok filtresini kaldır")}
                  >
                    <X className="w-3 h-3 hover:text-[#762F40]" />
                  </button>
                </span>
              )}

              {onlyCurated && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#ECE6DD] border border-[#302722]/15 rounded-xs text-[#302722]">
                  <span>{t("Editörün Önerileri")}</span>
                  <button
                    onClick={() => setOnlyCurated(false)}
                    aria-label={t("Öneri filtresini kaldır")}
                  >
                    <X className="w-3 h-3 hover:text-[#762F40]" />
                  </button>
                </span>
              )}

              <button
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 text-[#762F40] hover:underline font-semibold ml-2 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t("Tümünü Sıfırla")}</span>
              </button>
            </div>
          )}
        </div>

        {/* Product Grid: 2 cols on mobile, 3 on tablet, 3 or 4 on desktop */}
        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-8 sm:gap-y-10">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={onSelectProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        ) : (
          /* Empty State */
          <div className="py-20 text-center border border-[#302722]/10 bg-[#ECE6DD]/40 rounded-xs p-8 max-w-xl mx-auto">
            <h3 className="font-serif text-2xl text-[#302722] mb-2">
              {" "}
              {t("Eşleşen Ürün Bulunamadı")}{" "}
            </h3>
            <p className="text-xs sm:text-sm text-[#302722]/70 mb-6 font-light">
              {" "}
              {t(
                "Uyguladığınız arama kriteri veya fiyat aralığında şu an için ürün bulunmuyor.",
              )}{" "}
            </p>
            <button
              onClick={resetAllFilters}
              className="px-5 py-2.5 bg-[#302722] text-[#F6F2EB] text-xs font-semibold tracking-wider uppercase rounded-xs hover:bg-[#762F40] transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t("Filtreleri Temizle")}</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-xs bg-[#F6F2EB] h-full shadow-2xl p-6 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-200">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#302722]/10 mb-6">
                <h3 className="font-serif text-xl text-[#302722]">
                  {t("Filtreler")}
                </h3>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="p-1.5 text-[#302722]/70 hover:text-[#302722]"
                  aria-label={t("Filtreleri kapat")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Price Ranges */}
              <div className="mb-6">
                <span className="text-xs uppercase tracking-wider font-semibold text-[#302722]/70 block mb-3">
                  {" "}
                  {t("Fiyat Aralığı")}{" "}
                </span>
                <div className="space-y-2">
                  {[
                    { id: "all", label: t("Tümü") },
                    { id: "under1k", label: t("1.000 ₺ altı") },
                    { id: "1k_to_2.5k", label: t("1.000 ₺ – 2.500 ₺") },
                    { id: "2.5k_to_5k", label: t("2.500 ₺ – 5.000 ₺") },
                    { id: "over5k", label: t("5.000 ₺ üzeri") },
                  ].map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center gap-2.5 text-xs text-[#302722] cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="mobile_price"
                        checked={priceRange === item.id}
                        onChange={() => setPriceRange(item.id as any)}
                        className="text-[#762F40] focus:ring-[#762F40]"
                      />
                      <span>{t(item.label)}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Attributes */}
              <div className="mb-6 border-t border-[#302722]/10 pt-4">
                <span className="text-xs uppercase tracking-wider font-semibold text-[#302722]/70 block mb-3">
                  {" "}
                  {t("Özellikler")}{" "}
                </span>
                <div className="space-y-2.5">
                  <label className="flex items-center gap-2.5 text-xs text-[#302722] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyInStock}
                      onChange={(e) => setOnlyInStock(e.target.checked)}
                      className="rounded-xs text-[#762F40] focus:ring-[#762F40]"
                    />
                    <span>{t("Sadece Stoktaki Ürünler")}</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-[#302722] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyCurated}
                      onChange={(e) => setOnlyCurated(e.target.checked)}
                      className="rounded-xs text-[#762F40] focus:ring-[#762F40]"
                    />
                    <span>{t("Editörün Önerileri")}</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-[#302722]/10 space-y-2">
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full py-3 bg-[#762F40] text-[#F6F2EB] text-xs font-semibold uppercase tracking-wider rounded-xs text-center hover:bg-[#5C2331]"
              >
                {" "}
                {t("Sonuçları Gör (")}
                {filteredProducts.length})
              </button>
              {hasActiveFilters && (
                <button
                  onClick={resetAllFilters}
                  className="w-full py-2 text-xs text-[#302722]/75 hover:text-[#302722] underline"
                >
                  {" "}
                  {t("Filtreleri Sıfırla")}{" "}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
