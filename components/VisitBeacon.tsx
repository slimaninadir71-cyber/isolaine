"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Signale chaque page vue au compteur de visites du site (anonyme, sans cookie). */
export function VisitBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/admin")) return;
    try {
      // Provenance publicitaire, lue dans l'adresse d'arrivée (Google Ads, liens suivis)
      const q = new URLSearchParams(window.location.search);
      const src = q.get("gclid") || q.get("gbraid") || q.get("wbraid") ? "google-ads" : q.get("utm_source") || (q.get("fbclid") ? "facebook" : "");
      const data = JSON.stringify({ p: path, r: document.referrer, s: src });
      if (!navigator.sendBeacon?.("/api/visite", data)) fetch("/api/visite", { method: "POST", body: data, keepalive: true }).catch(() => {});
    } catch { /* jamais bloquant */ }
  }, [path]);
  return null;
}
