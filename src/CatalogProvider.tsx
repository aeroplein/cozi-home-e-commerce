import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { CatalogData } from "./types.ts";
import { fetchCatalog } from "./api.ts";
import { useI18n } from "./i18n/I18nProvider.tsx";

const emptyCatalog: CatalogData = {
  products: [],
  categories: [],
  translations: {},
};
const CatalogContext = createContext<{
  data: CatalogData;
  loading: boolean;
  error: string;
  reload: () => Promise<void>;
} | null>(null);

export function CatalogProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: CatalogData;
}) {
  const { setCatalogTranslations } = useI18n();
  const [data, setData] = useState(initialData || emptyCatalog);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    try {
      const catalog = await fetchCatalog();
      setCatalogTranslations(catalog.translations);
      setData({
        ...catalog,
        categories: catalog.categories.filter(
          (category) => category.slug === "all" || category.count > 0,
        ),
      });
      setError("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Katalog yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, [setCatalogTranslations]);
  useEffect(() => {
    if (!initialData) void reload();
  }, [reload, initialData]);
  useEffect(() => {
    if (initialData) return;
    const refresh = () => {
      void reload();
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [reload, initialData]);
  return (
    <CatalogContext.Provider value={{ data, loading, error, reload }}>
      {children}
    </CatalogContext.Provider>
  );
}
export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw Error("CatalogProvider is required");
  return context;
}
