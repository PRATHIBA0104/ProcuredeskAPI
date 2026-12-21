import { API_URL } from "./config";

/* Visitor tracking. Everything here is best effort: it must never break a page or block a click. */

export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "") ? (process.env.NEXT_PUBLIC_GA_ID as string) : "";

// Pages of the public website. Signed-in app screens are never tracked.
const PUBLIC_PATHS = ["/", "/about", "/services", "/blog", "/careers", "/contact", "/clients", "/testimonials", "/faqs", "/privacy", "/terms", "/login", "/register"];
export const isPublicPath = (p: string) => PUBLIC_PATHS.some((x) => (x === "/" ? p === "/" : p === x || p.startsWith(`${x}/`)));

const KEY = "procuredesk.visitor";

export function trackingAllowed(): boolean {
  if (typeof navigator === "undefined") return false;
  return navigator.doNotTrack !== "1"; // respect the browser's "Do Not Track" setting
}

function visitorId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9-]{8,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

function send(path: string, body: unknown) {
  try {
    const data = JSON.stringify(body);
    // keepalive lets the request finish even if the person leaves the page straight away
    void fetch(`${API_URL}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: data, keepalive: true }).catch(() => undefined);
  } catch {
    /* ignore */
  }
}

type EventType = "pageview" | "signup" | "enquiry" | "application";

export function trackEvent(type: EventType, extra: Record<string, string> = {}) {
  if (!trackingAllowed()) return;
  const id = visitorId();
  if (!id) return;
  let referrer = "";
  try {
    if (document.referrer && new URL(document.referrer).host !== location.host) referrer = document.referrer;
  } catch {
    /* ignore */
  }
  const utmSource = new URLSearchParams(location.search).get("utm_source") ?? "";
  send("/cms/public/track", { type, visitorId: id, path: location.pathname, ...(referrer && { referrer }), ...(utmSource && { utmSource }), ...extra });
  // The same moments are sent to Google Analytics with its standard event names.
  const ga = { signup: "sign_up", enquiry: "generate_lead", application: "submit_application", pageview: "" }[type];
  if (ga) gtagEvent(ga);
}

export function gtagEvent(name: string, params: Record<string, unknown> = {}) {
  try {
    const w = window as unknown as { gtag?: (...a: unknown[]) => void };
    if (GA_ID && trackingAllowed() && w.gtag) w.gtag("event", name, params);
  } catch {
    /* ignore */
  }
}

let errorsSent = 0;
export function reportBrowserError(message: string) {
  if (errorsSent >= 5) return; // a broken page can fire thousands: keep a few
  errorsSent += 1;
  send("/cms/public/client-errors", { message: String(message).slice(0, 300), path: location.pathname });
}
