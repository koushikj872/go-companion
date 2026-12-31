"use client";

import { useEffect } from "react";
import { BASE_PATH } from "@/lib/base-path";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    // Register only on production root deploys (skip staging subpath unless matching)
    if (window.location.protocol !== "https:" && window.location.hostname !== "localhost") return;
    if (BASE_PATH) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Non-fatal if browser disables SW
    });
  }, []);

  return null;
}
