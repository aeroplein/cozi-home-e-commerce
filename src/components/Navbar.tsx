/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";
import { Search, ShoppingBag, User, Menu, X, ArrowRight } from "lucide-react";
import { TicketLogo } from "./TicketLogo.tsx";
import { LanguageSwitcher } from "./LanguageSwitcher.tsx";
import { useCatalog } from "../CatalogProvider.tsx";
import { CategorySlug, ActiveView } from "../types.ts";

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenAccount: () => void;
  onOpenSearch: () => void;
  currentView: ActiveView;
}

export const Navbar: React.FC<NavbarProps> = ({
  cartCount,
  onOpenCart,
  onNavigate,
  onOpenAccount,
  onOpenSearch,
  currentView,
}) => {
  const { t } = useI18n();
  const {
    data: { categories },
  } = useCatalog();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (view: ActiveView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F6F2EB]/95 backdrop-blur-md border-b border-[#302722]/10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between min-h-18 gap-2 md:gap-8 flex-wrap py-2 sm:flex-nowrap">
          {/* Zone 1: Brand wordmark & Ticket Symbol */}
          <button
            onClick={() => handleNavClick({ type: "home" })}
            className="flex items-center gap-2 group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#762F40] rounded-sm py-1"
            aria-label={t("Cozi Home Ana Sayfa")}
          >
            <TicketLogo size="md" />
          </button>

          {/* Zone 2: 4–5 single-line clean text navigation links */}
          <nav className="hidden xl:flex items-center gap-5 text-[13px] font-medium tracking-wide text-[#302722]/80">
            {categories.slice(0, 6).map((category) => (
              <button
                key={category.slug}
                onClick={() =>
                  handleNavClick({
                    type: "catalog",
                    initialCategory: category.slug,
                  })
                }
                className="hover:text-[#762F40] py-1 cursor-pointer whitespace-nowrap"
              >
                {t(category.name)}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action cluster (Search, Account/Tracking, Cart) */}
          <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
            <LanguageSwitcher />
            {/* Search Button */}
            <button
              onClick={onOpenSearch}
              className="p-2 text-[#302722]/80 hover:text-[#762F40] hover:bg-[#EADBD5]/40 rounded-full transition-colors cursor-pointer min-h-11 min-w-11 flex items-center justify-center"
              aria-label={t("Ürün Ara")}
              title={t("Katalogda Ara")}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Account / Order Tracking Button */}
            <button
              onClick={onOpenAccount}
              className="p-2 text-[#302722]/80 hover:text-[#762F40] hover:bg-[#EADBD5]/40 rounded-full transition-colors cursor-pointer min-h-11 min-w-11 flex items-center justify-center gap-1.5"
              aria-label={t("Hesap ve Sipariş Takibi")}
              title={t("Hesap & Sipariş Takibi")}
            >
              <User className="w-4 h-4" />
              <span className="hidden xl:inline text-xs font-medium text-[#302722]/80">
                {t("Hesap")}
              </span>
            </button>

            {/* Cart Button with Count Badge */}
            <button
              onClick={onOpenCart}
              className="relative min-h-11 min-w-11 justify-center p-2 text-[#302722] hover:text-[#762F40] hover:bg-[#EADBD5]/40 rounded-full transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#762F40]"
              aria-label={t("Alışveriş Sepeti ({count} ürün)", {
                count: cartCount,
              })}
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#762F40] text-[#F6F2EB] text-[11px] font-bold w-4 h-4 rounded-full flex items-center justify-center font-mono">
                  {cartCount}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-medium text-[#302722]/90">
                {" "}
                {t("Sepet")} {cartCount > 0 ? `(${cartCount})` : ""}
              </span>
            </button>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden min-h-11 min-w-11 flex items-center justify-center p-2 text-[#302722] hover:bg-[#EADBD5]/40 rounded-md transition-colors"
              aria-label={mobileMenuOpen ? t("Menüyü kapat") : t("Menüyü aç")}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#302722]/10 bg-[#F6F2EB] px-6 py-6 shadow-xl animate-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col gap-4 text-base font-medium">
            {categories.map((category) => (
              <button
                key={category.slug}
                onClick={() =>
                  handleNavClick({
                    type: "catalog",
                    initialCategory: category.slug,
                  })
                }
                className="flex items-center justify-between text-left py-2 border-b border-[#302722]/5"
              >
                <span>{t(category.name)}</span>
                <ArrowRight className="w-4 h-4 opacity-40" />
              </button>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAccount();
                }}
                className="w-full py-2.5 px-4 rounded-sm border border-[#302722]/20 text-[#302722] text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#EADBD5]/40"
              >
                <User className="w-4 h-4" />
                <span>{t("Hesap & Sipariş Takibi")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
