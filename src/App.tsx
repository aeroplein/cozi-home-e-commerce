/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useI18n } from "./i18n/I18nProvider.tsx";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useCatalog } from "./CatalogProvider.tsx";
import {
  addCartItem,
  dismissCartWarnings,
  ensureGuestSession,
  fetchCart,
  fetchOrders,
  importLegacyCart,
  removeCartItem,
  RequestError,
  signOutGuest,
  updateCartItem,
} from "./api.ts";
import { CatalogTextScope } from "./i18n/I18nProvider.tsx";
import { readStoredCart } from "./utils/cart.ts";
import { useRoute } from "./utils/useRoute.ts";
import {
  Product,
  CartItem,
  ActiveView,
  CategorySlug,
  OrderConfirmationData,
  ServerCartData,
} from "./types.ts";
import { AnnouncementBar } from "./components/AnnouncementBar.tsx";
import { Navbar } from "./components/Navbar.tsx";
import { Hero } from "./components/Hero.tsx";
import { CategoryNav } from "./components/CategoryNav.tsx";
import { ProductCard } from "./components/ProductCard.tsx";
import { EditorialFeature } from "./components/EditorialFeature.tsx";
import { ProductList } from "./components/ProductList.tsx";
import { ProductDetail } from "./components/ProductDetail.tsx";
import { CartDrawer } from "./components/CartDrawer.tsx";
import { DemoCheckout } from "./components/DemoCheckout.tsx";
import { OrderSuccessView } from "./components/OrderSuccessView.tsx";
import { SearchModal } from "./components/SearchModal.tsx";
import { DemoAccountModal } from "./components/DemoAccountModal.tsx";
import { Footer } from "./components/Footer.tsx";
import { ArrowRight, Sparkles } from "lucide-react";

const LEGACY_CART_STORAGE_KEY = "ticket_cart_v1";
const LEGACY_IMPORT_KEY_STORAGE = "ticket_cart_import_key_v1";
const CART_SYNC_CHANNEL = "ticket_cart_sync";
const BOOTSTRAP_LOCK_NAME = "ticket_guest_cart_bootstrap";

const EMPTY_SERVER_CART: ServerCartData = {
  hasSession: false,
  version: 0,
  items: [],
  subtotalInKurus: 0,
  shippingInKurus: 0,
  totalInKurus: 0,
  importWarnings: [],
  translations: {},
};

async function withBootstrapLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request(BOOTSTRAP_LOCK_NAME, task);
  }
  return task();
}

export default function App() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useCatalog();
  const PRODUCTS = data.products;
  const [cartMessage, setCartMessage] = useState("");
  const [currentView, navigate] = useRoute();
  const [ordersLoaded, setOrdersLoaded] = useState(false);
  const [serverCart, setServerCart] =
    useState<ServerCartData>(EMPTY_SERVER_CART);
  const cartItems = serverCart.items;

  const [recentOrders, setRecentOrders] = useState<OrderConfirmationData[]>([]);
  const [orderHistoryError, setOrderHistoryError] = useState("");
  const orderGeneration = useRef(0);
  const cartGeneration = useRef(0);
  const cartVersionRef = useRef(0);
  const cartRequestSeq = useRef(0);
  const lastAppliedSeq = useRef(0);
  const cartQueue = useRef<Promise<unknown>>(Promise.resolve());
  const syncChannelRef = useRef<BroadcastChannel | null>(null);

  const broadcastSync = useCallback((type: "changed" | "logout") => {
    try {
      syncChannelRef.current?.postMessage({ type });
    } catch {}
  }, []);

  const applyCartSnapshot = useCallback(
    (
      next: ServerCartData,
      requestGen: number,
      requestSeq: number,
      options: { allowVersionReset?: boolean } = {},
    ) => {
      if (requestGen !== cartGeneration.current) return false;
      if (!options.allowVersionReset) {
        if (next.version < cartVersionRef.current) return false;
        if (
          next.version === cartVersionRef.current &&
          requestSeq < lastAppliedSeq.current
        )
          return false;
      }
      cartVersionRef.current = next.version;
      lastAppliedSeq.current = requestSeq;
      setServerCart(next);
      return true;
    },
    [],
  );

  const refreshCart = useCallback(
    async (options: { allowVersionReset?: boolean } = {}) => {
      const gen = cartGeneration.current;
      const seq = ++cartRequestSeq.current;
      try {
        const next = await fetchCart();
        applyCartSnapshot(next, gen, seq, options);
      } catch {}
    },
    [applyCartSnapshot],
  );

  const enqueueCartOp = useCallback(
    <T,>(op: () => Promise<T>): Promise<T> => {
      const run = cartQueue.current.then(op, op);
      cartQueue.current = run.catch(() => {});
      return run;
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const generation = ++orderGeneration.current;
    try {
      // Remove legacy browser-readable credentials and old customer snapshots.
      localStorage.removeItem("ticket_order_refs_v2");
      localStorage.removeItem("ticket_orders_v1");
    } catch {}
    fetchOrders()
      .then((result) => {
        if (active && generation === orderGeneration.current)
          setRecentOrders(result.orders);
      })
      .catch(() => {
        if (active && generation === orderGeneration.current)
          setOrderHistoryError("Siparişler yüklenemedi. Yeniden deneyin.");
      })
      .finally(() => {
        if (active) setOrdersLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load server cart and perform idempotent, lock-coordinated one-time migration
  // of any legacy localStorage cart without discarding items on network failure.
  useEffect(() => {
    let active = true;
    const bootCart = async () => {
      const hasLegacy = (() => {
        try {
          return Boolean(localStorage.getItem(LEGACY_CART_STORAGE_KEY));
        } catch {
          return false;
        }
      })();
      if (!hasLegacy) {
        await refreshCart({ allowVersionReset: true });
        return;
      }
      await enqueueCartOp(() =>
        withBootstrapLock(async () => {
          const gen = cartGeneration.current;
          let rawLegacy: string | null = null;
          try {
            rawLegacy = localStorage.getItem(LEGACY_CART_STORAGE_KEY);
          } catch {}
          if (!rawLegacy) {
            await refreshCart({ allowVersionReset: true });
            return;
          }
          const legacyItems = readStoredCart(rawLegacy);
          if (!legacyItems.length) {
            try {
              localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
              localStorage.removeItem(LEGACY_IMPORT_KEY_STORAGE);
            } catch {}
            await refreshCart({ allowVersionReset: true });
            return;
          }
          let importKey = "";
          try {
            importKey = localStorage.getItem(LEGACY_IMPORT_KEY_STORAGE) || "";
            if (!/^[a-f0-9-]{36}$/i.test(importKey)) {
              importKey = crypto.randomUUID();
              localStorage.setItem(LEGACY_IMPORT_KEY_STORAGE, importKey);
            }
          } catch {
            importKey = crypto.randomUUID();
          }
          try {
            let current = await fetchCart();
            if (!current.hasSession) {
              current = await ensureGuestSession();
            }
            const seq = ++cartRequestSeq.current;
            const result = await importLegacyCart(
              legacyItems.map((item) => ({
                productId: item.product.id,
                variantId: item.variantId || "",
                selectedColor: item.selectedColor,
                quantity: item.quantity,
              })),
              current.version,
              importKey,
            );
            try {
              localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
              localStorage.removeItem(LEGACY_IMPORT_KEY_STORAGE);
            } catch {}
            if (active) {
              applyCartSnapshot(result.cart, gen, seq, {
                allowVersionReset: true,
              });
              broadcastSync("changed");
            }
          } catch {
            // Keep legacy localStorage intact on failure so the next load retries safely.
            if (active) await refreshCart({ allowVersionReset: true });
          }
        }),
      );
    };
    void bootCart();
    return () => {
      active = false;
    };
  }, [applyCartSnapshot, broadcastSync, enqueueCartOp, refreshCart]);

  // Cross-tab cart and logout synchronization
  useEffect(() => {
    const onFocus = () => {
      void refreshCart();
    };
    window.addEventListener("focus", onFocus);
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CART_SYNC_CHANNEL);
      syncChannelRef.current = channel;
      channel.onmessage = (event) => {
        if (event.data?.type === "logout") {
          cartGeneration.current++;
          orderGeneration.current++;
          cartVersionRef.current = 0;
          lastAppliedSeq.current = 0;
          setServerCart(EMPTY_SERVER_CART);
          setRecentOrders([]);
          setOrderHistoryError("");
          setIsAccountOpen(false);
        } else if (event.data?.type === "changed") {
          cartGeneration.current++;
          void refreshCart({ allowVersionReset: true });
        }
      };
    }
    return () => {
      window.removeEventListener("focus", onFocus);
      channel?.close();
      if (syncChannelRef.current === channel) syncChannelRef.current = null;
    };
  }, [refreshCart]);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);

  const refreshOrders = () => {
    const generation = ++orderGeneration.current;
    setOrderHistoryError("");
    fetchOrders()
      .then((result) => {
        if (generation === orderGeneration.current)
          setRecentOrders(result.orders);
      })
      .catch(() => {
        if (generation === orderGeneration.current)
          setOrderHistoryError("Siparişler yüklenemedi. Yeniden deneyin.");
      });
  };
  const handleOpenAccount = () => {
    setIsAccountOpen(true);
    refreshOrders();
  };
  const handleGuestSignOut = async () => {
    await enqueueCartOp(() =>
      withBootstrapLock(async () => {
        await signOutGuest();
      }),
    );
    cartGeneration.current++;
    orderGeneration.current++;
    cartVersionRef.current = 0;
    lastAppliedSeq.current = 0;
    setServerCart(EMPTY_SERVER_CART);
    setRecentOrders([]);
    setOrderHistoryError("");
    setIsAccountOpen(false);
    navigate({ type: "home" }, { replace: true });
    broadcastSync("logout");
  };

  // Back and forward must not leave a drawer or dialog open over another page.
  useEffect(() => {
    const closeOverlays = () => {
      setIsCartOpen(false);
      setIsSearchOpen(false);
      setIsAccountOpen(false);
    };
    window.addEventListener("popstate", closeOverlays);
    return () => window.removeEventListener("popstate", closeOverlays);
  }, []);

  const handleCartMutationError = useCallback(
    (err: unknown, gen: number, seq: number) => {
      if (err instanceof RequestError) {
        if (err.details?.cart) {
          if (err.code === "CART_CONFLICT") cartGeneration.current++;
          const targetGen =
            err.code === "CART_CONFLICT" ? cartGeneration.current : gen;
          applyCartSnapshot(err.details.cart, targetGen, seq, {
            allowVersionReset: err.code === "CART_CONFLICT",
          });
        }
        setCartMessage(err.message);
      } else {
        setCartMessage("Sepet güncellenemedi. Lütfen tekrar deneyin.");
      }
    },
    [applyCartSnapshot],
  );

  // Server-backed cart operations
  const handleAddToCart = (
    product: Product,
    colorName?: string,
    quantity: number = 1,
  ) => {
    const chosen =
      product.colors.find((color) => color.name === colorName) ||
      (colorName ? undefined : product.colors.find((color) => color.inStock));
    if (!chosen?.id || !chosen.inStock || !Number.isInteger(quantity) || quantity < 1) {
      setCartMessage("Seçilen ürün veya varyant stokta yok.");
      return;
    }
    const variantId = chosen.id;
    void enqueueCartOp(async () => {
      const runAdd = async () => {
        const gen = cartGeneration.current;
        let expectedVersion = cartVersionRef.current;
        if (expectedVersion === 0) {
          const latest = await fetchCart();
          if (gen !== cartGeneration.current) return;
          expectedVersion = latest.version;
          const fetchSeq = ++cartRequestSeq.current;
          applyCartSnapshot(latest, gen, fetchSeq, { allowVersionReset: true });
        }
        const seq = ++cartRequestSeq.current;
        try {
          const next = await addCartItem(variantId, quantity, expectedVersion);
          if (applyCartSnapshot(next, gen, seq)) {
            setCartMessage("");
            setIsCartOpen(true);
            broadcastSync("changed");
          }
        } catch (err) {
          handleCartMutationError(err, gen, seq);
        }
      };
      if (cartVersionRef.current === 0) {
        await withBootstrapLock(runAdd);
      } else {
        await runAdd();
      }
    });
  };

  const handleUpdateQuantity = (
    productId: string,
    color: string,
    newQty: number,
  ) => {
    const item = cartItems.find(
      (entry) =>
        entry.product.id === productId && entry.selectedColor === color,
    );
    const variantId =
      item?.variantId ||
      PRODUCTS.find((product) => product.id === productId)?.colors.find(
        (variant) => variant.name === color,
      )?.id;
    if (!variantId) return;
    if (newQty <= 0) {
      handleRemoveFromCart(productId, color);
      return;
    }
    void enqueueCartOp(async () => {
      const gen = cartGeneration.current;
      const seq = ++cartRequestSeq.current;
      try {
        const next = await updateCartItem(
          variantId,
          newQty,
          cartVersionRef.current,
        );
        if (applyCartSnapshot(next, gen, seq)) {
          setCartMessage("");
          broadcastSync("changed");
        }
      } catch (err) {
        handleCartMutationError(err, gen, seq);
      }
    });
  };

  const handleRemoveFromCart = (productId: string, color: string) => {
    const item = cartItems.find(
      (entry) =>
        entry.product.id === productId && entry.selectedColor === color,
    );
    const variantId =
      item?.variantId ||
      PRODUCTS.find((product) => product.id === productId)?.colors.find(
        (variant) => variant.name === color,
      )?.id;
    if (!variantId) return;
    void enqueueCartOp(async () => {
      const gen = cartGeneration.current;
      const seq = ++cartRequestSeq.current;
      try {
        const next = await removeCartItem(variantId, cartVersionRef.current);
        if (applyCartSnapshot(next, gen, seq)) {
          setCartMessage("");
          broadcastSync("changed");
        }
      } catch (err) {
        handleCartMutationError(err, gen, seq);
      }
    });
  };

  const handleDismissWarnings = () => {
    if (!serverCart.importWarnings.length || cartVersionRef.current < 1) return;
    void enqueueCartOp(async () => {
      const gen = cartGeneration.current;
      const seq = ++cartRequestSeq.current;
      try {
        const next = await dismissCartWarnings(cartVersionRef.current);
        if (applyCartSnapshot(next, gen, seq)) broadcastSync("changed");
      } catch (err) {
        handleCartMutationError(err, gen, seq);
      }
    });
  };

  const handleServerCartUpdated = useCallback(
    (next: ServerCartData) => {
      cartGeneration.current++;
      const seq = ++cartRequestSeq.current;
      applyCartSnapshot(next, cartGeneration.current, seq, {
        allowVersionReset: true,
      });
      broadcastSync("changed");
    },
    [applyCartSnapshot, broadcastSync],
  );

  // View navigation handlers
  const handleNavigateToCatalog = (
    category: CategorySlug = "all",
    searchQuery: string = "",
  ) => {
    navigate({ type: "catalog", initialCategory: category, searchQuery });
  };

  const handleSelectProduct = (product: Product, colorName?: string) => {
    navigate({
      type: "product",
      productSlug: product.slug,
      initialColor: colorName,
    });
  };

  const handleOrderCompleted = (order: OrderConfirmationData) => {
    orderGeneration.current++;
    cartGeneration.current++;
    setRecentOrders((prev) => [order, ...prev]);
    setServerCart((prev) => ({
      ...prev,
      items: [],
      subtotalInKurus: 0,
      shippingInKurus: 0,
      totalInKurus: 0,
    }));
    // Replace the checkout entry so "back" does not return to an emptied cart.
    navigate({ type: "order_success", orderId: order.orderId }, { replace: true });
    window.scrollTo({ top: 0 });
    broadcastSync("changed");
    void refreshCart({ allowVersionReset: true });
    void reload();
  };

  const totalCartCount = cartItems.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );

  // Find active product for PDP
  const activeProduct =
    currentView.type === "product"
      ? PRODUCTS.find((p) => p.slug === currentView.productSlug)
      : null;

  // New arrivals for homepage
  const newArrivals = (
    PRODUCTS.some((product) => product.isNew)
      ? PRODUCTS.filter((product) => product.isNew)
      : PRODUCTS
  ).slice(0, 4);

  const activeOrder =
    currentView.type === "order_success"
      ? recentOrders.find((order) => order.orderId === currentView.orderId)
      : undefined;

  // Editorial featured product (Vapur Tote)
  const featuredEditorialProduct = PRODUCTS.find(
    (p) => p.slug === "keten-runner",
  );

  if (loading || error)
    return (
      <div className="min-h-screen bg-[#F6F2EB] flex items-center justify-center p-8">
        <div role={error ? "alert" : "status"} className="text-center">
          <h1 className="font-serif text-3xl mb-4">Cozi Home</h1>
          <p>{t(error ? "Katalog yüklenemedi." : "Katalog yükleniyor...")}</p>
          {error && (
            <button
              className="mt-4 underline"
              onClick={() => {
                void reload();
              }}
            >
              {t("Tekrar Dene")}
            </button>
          )}
        </div>
      </div>
    );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F2EB] text-[#302722]">
      {/* 1. Compact Announcement Bar */}
      <AnnouncementBar />

      {/* 2. Top Bar Navigation */}
      <Navbar
        cartCount={totalCartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onNavigate={navigate}
        onOpenAccount={handleOpenAccount}
        onOpenSearch={() => setIsSearchOpen(true)}
        currentView={currentView}
      />

      {cartMessage && (
        <div
          role="alert"
          className="border-b border-[#762F40]/30 bg-[#EADBD5] p-3 text-center text-sm"
        >
          {t(cartMessage)}{" "}
          <button className="underline ml-3" onClick={() => setCartMessage("")}>
            {t("Kapat")}
          </button>
        </div>
      )}
      {/* 3. Main Dynamic Content */}
      <main className="flex-1">
        {/* HOMEPAGE VIEW */}
        {currentView.type === "home" && (
          <div>
            {/* Hero */}
            <Hero
              product={
                PRODUCTS.find(
                  (product) => product.slug === "waffle-yatak-ortusu",
                ) || PRODUCTS[0]
              }
              onProductClick={handleSelectProduct}
              onExploreClick={() => handleNavigateToCatalog("all")}
              onStoryClick={() => {
                const el = document.getElementById("editoryal-hikaye");
                if (el) el.scrollIntoView({ behavior: "smooth" });
              }}
            />

            {/* Navigable Categories */}
            <CategoryNav
              onSelectCategory={(cat) => handleNavigateToCatalog(cat)}
            />

            {/* Yeni Gelenler (New Arrivals) Section */}
            <section className="py-12 sm:py-16 bg-[#F6F2EB] border-t border-[#302722]/10">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 pb-4 border-b border-[#302722]/10 gap-4">
                  <div>
                    <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#762F40] block mb-1">
                      {" "}
                      {t("Koleksiyon")}{" "}
                    </span>
                    <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#302722]">
                      {" "}
                      {t("Yeni Gelen Parçalar")}{" "}
                    </h2>
                  </div>
                  <button
                    onClick={() => handleNavigateToCatalog("all")}
                    className="text-xs uppercase tracking-wider font-semibold text-[#302722] hover:text-[#762F40] transition-colors flex items-center gap-1.5 min-h-11 self-start sm:self-auto cursor-pointer"
                  >
                    <span>
                      {t("Tümünü Gör ({count})", { count: PRODUCTS.length })}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {!PRODUCTS.length && (
                  <p role="status" className="py-12 text-sm">
                    {t("Henüz yayınlanmış ürün yok.")}
                  </p>
                )}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
                  {newArrivals.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={handleSelectProduct}
                      onQuickAdd={(p, c) => handleAddToCart(p, c, 1)}
                    />
                  ))}
                </div>
              </div>
            </section>

            {/* Editorial Feature Section */}
            {featuredEditorialProduct && (
              <div id="editoryal-hikaye">
                <EditorialFeature
                  product={featuredEditorialProduct}
                  onSelectProduct={handleSelectProduct}
                  onAddToCart={(p) => handleAddToCart(p, undefined, 1)}
                />
              </div>
            )}
          </div>
        )}

        {/* CATALOG / PRODUCT LIST VIEW */}
        {currentView.type === "catalog" && (
          <ProductList
            products={PRODUCTS}
            initialCategory={currentView.initialCategory || "all"}
            initialSearchQuery={currentView.searchQuery || ""}
            onAddressChange={(initialCategory, searchQuery, replace) =>
              navigate(
                { type: "catalog", initialCategory, searchQuery },
                { replace },
              )
            }
            onSelectProduct={handleSelectProduct}
            onQuickAdd={(p, c) => handleAddToCart(p, c, 1)}
          />
        )}

        {/* PRODUCT DETAIL VIEW (PDP) */}
        {currentView.type === "product" && activeProduct && (
          <ProductDetail
            key={activeProduct.id}
            product={activeProduct}
            initialColor={currentView.initialColor}
            allProducts={PRODUCTS}
            onBack={() => handleNavigateToCatalog(activeProduct.category)}
            onAddToCart={handleAddToCart}
            onSelectRelated={handleSelectProduct}
          />
        )}

        {/* CHECKOUT VIEW */}
        {currentView.type === "checkout" && (
          <DemoCheckout
            cartItems={cartItems}
            cartVersion={serverCart.version}
            cartTotals={{
              subtotalInKurus: serverCart.subtotalInKurus,
              shippingInKurus: serverCart.shippingInKurus,
              totalInKurus: serverCart.totalInKurus,
            }}
            onBackToCart={() => setIsCartOpen(true)}
            onCartUpdated={handleServerCartUpdated}
            onRefreshCart={() => refreshCart({ allowVersionReset: true })}
            onOrderCompleted={handleOrderCompleted}
          />
        )}

        {/* ORDER SUCCESS / TRACKING VIEW */}
        {currentView.type === "order_success" &&
          (activeOrder ? (
            <CatalogTextScope translations={activeOrder.translations || {}}>
              <OrderSuccessView
                order={activeOrder}
                onContinueShopping={() => navigate({ type: "home" })}
              />
            </CatalogTextScope>
          ) : (
            <p role="status" className="p-12 text-center">
              {t(
                !ordersLoaded
                  ? "Katalog yükleniyor..."
                  : orderHistoryError || "Sipariş bulunamadı.",
              )}
            </p>
          ))}
      </main>

      {currentView.type === "product" && !activeProduct && (
        <p className="p-12 text-center">{t("Ürün artık satışta değil.")}</p>
      )}
      {/* 4. Informative Footer */}
      <Footer
        onNavigate={navigate}
        onOpenAccount={handleOpenAccount}
      />

      {/* 5. Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        importWarnings={serverCart.importWarnings}
        onDismissWarnings={handleDismissWarnings}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveFromCart}
        onProceedToCheckout={() => navigate({ type: "checkout" })}
        onContinueShopping={() => handleNavigateToCatalog("all")}
      />

      {/* 6. Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectProduct={handleSelectProduct}
        onViewAllResults={(query) => handleNavigateToCatalog("all", query)}
      />

      {/* 7. Demo Account & Order Tracking Modal */}
      <DemoAccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        recentOrders={recentOrders}
        historyError={orderHistoryError}
        onRetry={refreshOrders}
        onSignOut={handleGuestSignOut}
        onSelectOrderToView={(order) =>
          navigate({ type: "order_success", orderId: order.orderId })
        }
      />
    </div>
  );
}
