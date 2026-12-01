import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  LANGUAGE_STORAGE_KEY,
  LOCALES,
  isLanguage,
  translate,
  formatPrice,
  formatOrderDate,
  type Language,
} from "./core.ts";
import type { CatalogTranslations } from "../types.ts";

function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    /* Language selection also works when browser storage is unavailable. */
  }
  return "tr";
}

function createValue(
  language: Language,
  setLanguage: (language: Language) => void,
  catalogTranslations: CatalogTranslations,
  setCatalogTranslations: React.Dispatch<
    React.SetStateAction<CatalogTranslations>
  >,
) {
  return {
    language,
    locale: LOCALES[language],
    setLanguage,
    catalogTranslations,
    setCatalogTranslations,
    t: (source: string | undefined, values?: Record<string, string | number>) =>
      translate(
        language,
        source && catalogTranslations[source]
          ? catalogTranslations[source][language] ||
              catalogTranslations[source].tr
          : source,
        values,
      ),
    formatPrice: (kurus: number, decimals = false) =>
      formatPrice(language, kurus, decimals),
    formatOrderDate: (value: string, delivery = false) =>
      formatOrderDate(language, value, delivery),
  };
}

const I18nContext = createContext<ReturnType<typeof createValue> | null>(null);

export function I18nProvider({
  children,
  initialCatalogTranslations = {},
}: {
  children: React.ReactNode;
  initialCatalogTranslations?: CatalogTranslations;
}) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [catalogTranslations, setCatalogTranslations] =
    useState<CatalogTranslations>(initialCatalogTranslations);
  const value = useMemo(
    () =>
      createValue(
        language,
        setLanguage,
        catalogTranslations,
        setCatalogTranslations,
      ),
    [language, catalogTranslations],
  );
  useEffect(() => {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      /* Optional persistence. */
    }
    document.documentElement.lang = language;
    document.title = translate(
      language,
      "Cozi Home — Ev & Dekorasyon",
    );
    const description = translate(
      language,
      "Kupalar, kokulu mumlar ve doğal dokulu ev tekstili. Cozi Home ile evinize sıcak bir dokunuş.",
    );
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", description);
    document
      .querySelector('meta[property="og:title"]')
      ?.setAttribute("content", document.title);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute("content", description);
  }, [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}

export function CatalogTextScope({
  translations,
  children,
}: {
  translations: CatalogTranslations;
  children: React.ReactNode;
}) {
  const parent = useI18n();
  const value = {
    ...parent,
    t: (
      source: string | undefined,
      values?: Record<string, string | number>,
    ) =>
      source && translations[source]
        ? translate(
            parent.language,
            translations[source][parent.language] || translations[source].tr,
            values,
          )
        : parent.t(source, values),
  };
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
