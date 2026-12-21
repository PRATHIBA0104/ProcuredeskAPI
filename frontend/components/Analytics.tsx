"use client";

import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect } from "react";
import { GA_ID, isPublicPath, reportBrowserError, trackEvent, trackingAllowed } from "@/lib/track";

/** Google Analytics 4 (only when NEXT_PUBLIC_GA_ID is set), our own page-view counter, and browser error reports. */
export function Analytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!isPublicPath(pathname)) return;
    trackEvent("pageview");
    try {
      const w = window as unknown as { gtag?: (...a: unknown[]) => void };
      if (GA_ID && trackingAllowed()) w.gtag?.("event", "page_view", { page_path: pathname, page_location: location.href });
    } catch {
      /* ignore */
    }
  }, [pathname]);

  useEffect(() => {
    const onError = (e: ErrorEvent) => reportBrowserError(e.message || "Script error");
    const onRejection = (e: PromiseRejectionEvent) => reportBrowserError(`Unhandled promise: ${e.reason?.message ?? e.reason ?? "unknown"}`);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  if (!GA_ID) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        window.gtag = gtag;
        gtag('js', new Date());
        gtag('config', '${GA_ID}', { send_page_view: false, anonymize_ip: true });
      `}</Script>
    </>
  );
}
