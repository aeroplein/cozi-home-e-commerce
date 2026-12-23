/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React from "react";
import { TicketLogo, TicketSymbol } from "./TicketLogo.tsx";
import { CategorySlug, ActiveView } from "../types.ts";
import { useCatalog } from "../CatalogProvider.tsx";

interface FooterProps {
  onNavigate: (view: ActiveView) => void;
  onOpenAccount: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigate,
  onOpenAccount,
}) => {
  const { t } = useI18n();
  const {
    data: { categories },
  } = useCatalog();

  return (
    <footer className="bg-[#302722] text-[#F6F2EB] pt-16 pb-12 border-t border-[#302722]/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top 4-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-[#F6F2EB]/15 text-left">
          {/* Brand Manifesto (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <TicketLogo
              size="md"
              className="text-[#F6F2EB] [&_span]:text-[#F6F2EB]"
            />
            <p className="text-xs sm:text-sm text-[#F6F2EB]/70 leading-relaxed font-light max-w-sm">
              {" "}
              {t(
                "Cozi Home, evde iyi hissettiren küçük detayları bir araya getirir. Seramik kupalar, kokulu mumlar ve doğal dokulu tekstillerle sade, sıcak ve sana ait bir yaşam alanı.",
              )}{" "}
            </p>
            <div className="pt-2 flex items-center gap-2 text-xs text-[#EADBD5]/70">
              <TicketSymbol size="sm" />
              <span>{t("EVİNİN EN GÜZEL HÂLİ")}</span>
            </div>
          </div>

          {/* Categories Navigation (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.2em] font-semibold text-[#EADBD5]">
              {" "}
              {t("Kategoriler")}{" "}
            </h3>
            <ul className="text-xs text-[#F6F2EB]/80 font-light">
              {categories
                .filter((category) => category.slug !== "all")
                .map((category) => (
                  <li key={category.slug}>
                    <button
                      onClick={() =>
                        onNavigate({
                          type: "catalog",
                          initialCategory: category.slug,
                        })
                      }
                      className="min-h-11 hover:text-[#EADBD5] cursor-pointer"
                    >
                      {t(category.name)}
                    </button>
                  </li>
                ))}
            </ul>
          </div>

          {/* Customer Service & Tracking (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.2em] font-semibold text-[#EADBD5]">
              {" "}
              {t("Müşteri Deneyimi")}{" "}
            </h3>
            <ul className="text-xs text-[#F6F2EB]/80 font-light">
              <li>
                <button
                  onClick={onOpenAccount}
                  className="min-h-11 hover:text-[#EADBD5] transition-colors cursor-pointer text-left"
                >
                  {" "}
                  {t("Sipariş Takibi")}{" "}
                </button>
              </li>
              <li>
                <button
                  onClick={onOpenAccount}
                  className="min-h-11 hover:text-[#EADBD5] transition-colors cursor-pointer text-left"
                >
                  {" "}
                  {t("Demo Hesabım")}{" "}
                </button>
              </li>
              <li className="py-1">
                <span className="text-[#F6F2EB]/70">
                  {t("Teslimat ve iade işlemleri demo kapsamındadır.")}
                </span>
              </li>
              <li className="py-1">
                <span className="text-[#F6F2EB]/70">
                  {t("Gerçek satış yapılmaz.")}
                </span>
              </li>
              <li className="py-1">
                <span className="text-[#F6F2EB]/70">
                  {t("Bakım ve Garanti Rehberi")}
                </span>
              </li>
            </ul>
          </div>

          {/* Newsletter Signup (3 cols) */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs uppercase tracking-[0.2em] font-semibold text-[#EADBD5]">
              {" "}
              {t("Bülten & Yeni Gelenler")}{" "}
            </h3>
            <p className="text-xs text-[#F6F2EB]/70 leading-relaxed font-light">
              {" "}
              {t(
                "Yeni koleksiyonlar ve evine ilham verecek fikirler için.",
              )}{" "}
            </p>

            <p className="text-xs leading-relaxed">
              {t("Bülten kaydı henüz açık değil; e-posta toplanmaz.")}
            </p>
            <a
              href="/prototype-information"
              className="inline-flex items-center min-h-11 underline text-xs"
            >
              {t("Prototip ve veri bilgileri")}
            </a>
          </div>
        </div>

        {/* Bottom Perforated Ticket Motif Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#F6F2EB]/70">
          <div className="flex items-center gap-2">
            <span>{t("© 2026 Cozi Home STORE. TÜM HAKLARI SAKLIDIR.")}</span>
          </div>

          <div className="text-center sm:text-right">
            <span>{t("EV & DEKORASYON · PROTOTİP MAĞAZA")}</span>
          </div>
        </div>
        <a
          href="/admin"
          className="inline-flex items-center min-h-11 mt-6 text-xs underline text-[#F6F2EB]/70"
        >
          {t("Mağaza Yönetimi")}
        </a>
      </div>
    </footer>
  );
};
