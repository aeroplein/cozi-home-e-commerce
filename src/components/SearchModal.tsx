/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState, useEffect, useRef } from "react";
import { Search, X, ArrowRight } from "lucide-react";
import { useCatalog } from "../CatalogProvider.tsx";
import { matchesProductSearch } from "../i18n/search.ts";
import { Product } from "../types.ts";
import { useModalFocus } from "../utils/useModalFocus.ts";
import { ImageWithFallback } from "./ImageWithFallback.tsx";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onViewAllResults: (query: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectProduct,
  onViewAllResults,
}) => {
  const { t, language, formatPrice } = useI18n();
  const {
    data: { products: PRODUCTS, translations },
  } = useCatalog();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useModalFocus(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const trimmed = query.trim();
  const results = trimmed
    ? PRODUCTS.filter((product) =>
        matchesProductSearch(product, trimmed, language, translations),
      )
    : [];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    if (e.key === "Enter" && trimmed) {
      onViewAllResults(trimmed);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[#302722]/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-2xl bg-[#F6F2EB] rounded-sm shadow-2xl border border-[#302722]/15 overflow-hidden flex flex-col max-h-[80vh]"
        role="dialog"
        aria-modal="true"
        aria-label={t("Ürün Arama")}
      >
        {/* Search Input Bar */}
        <div className="p-4 sm:p-5 border-b border-[#302722]/10 flex items-center gap-3 bg-[#F6F2EB]">
          <Search className="w-5 h-5 text-[#302722]/60 shrink-0" />
          <input
            aria-label={t("Ürün Arama")}
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t(
              "Ürün, kategori veya malzeme ara (örn: kupa, mum, keten)...",
            )}
            className="w-full bg-transparent text-[#302722] placeholder-[#302722]/40 text-base sm:text-lg focus:outline-hidden"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="p-1 text-[#302722]/50 hover:text-[#302722]"
              aria-label={t("Aramayı temizle")}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="text-xs uppercase font-medium tracking-wider text-[#302722]/60 hover:text-[#302722] px-2 py-1 ml-1"
          >
            {" "}
            {t("Kapat")}{" "}
          </button>
        </div>

        {/* Results Area */}
        <div className="overflow-y-auto p-4 sm:p-6 flex-1 divide-y divide-[#302722]/5">
          {trimmed && results.length > 0 ? (
            <div>
              <div className="flex items-center justify-between pb-3 text-xs text-[#302722]/60 font-medium">
                <span>
                  {results.length} {t("ürün bulundu")}
                </span>
                <button
                  onClick={() => {
                    onViewAllResults(trimmed);
                    onClose();
                  }}
                  className="text-[#762F40] hover:underline flex items-center gap-1 font-semibold"
                >
                  {" "}
                  {t("Tümünü Katalogda Gör")}{" "}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {results.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => {
                      onSelectProduct(product);
                      onClose();
                    }}
                    className="flex items-center gap-3 p-2.5 rounded-sm hover:bg-[#EADBD5]/40 text-left transition-colors group cursor-pointer border border-transparent hover:border-[#302722]/10"
                  >
                    <div className="w-16 h-16 shrink-0 rounded-xs overflow-hidden bg-[#ECE6DD]">
                      <ImageWithFallback
                        src={product.images.primary}
                        alt={t(product.name)}
                        fallbackTitle={t(product.name)}
                        containerClassName="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] uppercase tracking-wider text-[#302722]/60 font-medium block">
                        {t(product.categoryLabel)}
                      </span>
                      <h4 className="text-sm font-semibold text-[#302722] truncate group-hover:text-[#762F40] transition-colors">
                        {t(product.name)}
                      </h4>
                      <span className="text-xs font-mono font-medium text-[#762F40]">
                        {formatPrice(product.priceInKurus)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : trimmed && results.length === 0 ? (
            <div className="py-12 text-center text-[#302722]/70">
              <p className="font-serif text-lg mb-1">
                "{query}
                {t('" için ürün bulunamadı')}
              </p>
              <p className="text-xs text-[#302722]/50">
                {" "}
                {t(
                  "Farklı bir arama terimi deneyebilir veya kategorilere göz atabilirsiniz.",
                )}{" "}
              </p>
            </div>
          ) : (
            <div className="py-6">
              <span className="text-xs uppercase tracking-wider font-semibold text-[#302722]/50 block mb-3">
                {" "}
                {t("Önerilen Aramalar")}{" "}
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  t("Seramik Kupa"),
                  t("Kokulu Mum"),
                  t("Keten"),
                  "Runner",
                  t("Yatak Örtüsü"),
                ].map((term) => (
                  <button
                    key={term}
                    onClick={() => setQuery(term)}
                    className="px-3 py-1.5 rounded-xs bg-[#EADBD5]/50 text-xs font-medium text-[#302722] hover:bg-[#762F40] hover:text-[#F6F2EB] transition-colors"
                  >
                    {t(term)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
