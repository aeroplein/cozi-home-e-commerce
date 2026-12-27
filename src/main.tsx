import { createRoot } from "react-dom/client";
import { lazy, Suspense } from "react";
import App from "./App.tsx";
import "./index.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/400-italic.css";
import "@fontsource/plus-jakarta-sans/300.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import { I18nProvider } from "./i18n/I18nProvider.tsx";
import { CatalogProvider } from "./CatalogProvider.tsx";
import { PrototypeInformation } from "./components/PrototypeInformation.tsx";
const AdminApp = lazy(() =>
  import("./admin/AdminApp.tsx").then((module) => ({
    default: module.AdminApp,
  })),
);

createRoot(document.getElementById("root")!).render(
  window.location.pathname === "/prototype-information" ? (
    <PrototypeInformation />
  ) : window.location.pathname === "/admin" ? (
    <Suspense
      fallback={<p className="p-12 text-center">Yönetim yükleniyor…</p>}
    >
      <AdminApp />
    </Suspense>
  ) : (
    <I18nProvider>
      <CatalogProvider>
        <App />
      </CatalogProvider>
    </I18nProvider>
  ),
);
