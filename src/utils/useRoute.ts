import { useCallback, useEffect, useState } from "react";
import type { ActiveView } from "../types.ts";
import { pathToView, viewToPath } from "./routes.ts";

const readView = (): ActiveView =>
  typeof window === "undefined"
    ? { type: "home" }
    : pathToView(
        window.location.pathname,
        window.location.search,
        window.history.state,
      );

export function useRoute() {
  const [view, setView] = useState<ActiveView>(readView);

  useEffect(() => {
    const onPopState = () => setView(readView());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = useCallback(
    (next: ActiveView, { replace = false } = {}) => {
      const path = viewToPath(next);
      const state =
        next.type === "order_success"
          ? { orderId: next.orderId }
          : next.type === "product" && next.initialColor
            ? { color: next.initialColor }
            : null;
      const current = window.location.pathname + window.location.search;
      window.history[
        replace || path === current ? "replaceState" : "pushState"
      ](state, "", path);
      setView(next);
      // Back and forward keep the browser's own scroll position.
      if (!replace) window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [],
  );

  return [view, navigate] as const;
}
