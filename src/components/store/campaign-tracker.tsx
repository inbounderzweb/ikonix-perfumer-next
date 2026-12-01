"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { CLICK_ID_KEYS, UTM_KEYS, hasCampaign } from "@/lib/utm";

/**
 * Records a landing from a marketing campaign (UTM tags or an ad click id) once per browser tab.
 * Pages stay statically cached: the server only sees a small same-origin beacon. Renders nothing.
 */
export function CampaignTracker() {
  const pathname = usePathname();
  const sp = useSearchParams();
  useEffect(() => {
    if (!hasCampaign(sp)) return;
    const sig = [...UTM_KEYS, ...CLICK_ID_KEYS].map((k) => sp.get(k) ?? "").join("|");
    const seenKey = `ikx_utm:${sig}`;
    try { if (sessionStorage.getItem(seenKey)) return; sessionStorage.setItem(seenKey, "1"); } catch { /* private mode: server dedupes too */ }
    const url = `${pathname}?${sp.toString()}`;
    const referrer = document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : undefined;
    fetch("/api/track/campaign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, referrer }), keepalive: true, credentials: "same-origin" }).catch(() => {});
  }, [pathname, sp]);
  return null;
}
