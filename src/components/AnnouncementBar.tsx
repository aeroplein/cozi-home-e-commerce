/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "../i18n/I18nProvider.tsx";

import React, { useState } from "react";
import { X, Sparkles } from "lucide-react";

export const AnnouncementBar: React.FC = () => {
  const { t } = useI18n();
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <div className="bg-[#302722] text-[#F6F2EB] text-xs py-2 px-4 transition-all duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex-1 flex items-center justify-center gap-2 text-center text-[12px] font-medium tracking-wide">
          <Sparkles className="w-3.5 h-3.5 text-[#EADBD5]/80 hidden sm:inline" />
          <span>{t("Prototip mağaza · Gerçek satış yapılmaz")}</span>
          <span className="opacity-40" aria-hidden="true">
            ·
          </span>
          <span>{t("Demo fiyatlar ve stoklar")}</span>
          <span className="opacity-40 hidden md:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden md:inline">
            {t("Yalnızca kurgu bilgiler kullanın")}
          </span>
        </div>
        <button
          onClick={() => setIsVisible(false)}
          className="text-[#F6F2EB]/70 hover:text-[#F6F2EB] min-h-11 min-w-11 inline-flex items-center justify-center -my-2 -mr-3 transition-colors ml-1"
          aria-label={t("Duyuruyu kapat")}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
