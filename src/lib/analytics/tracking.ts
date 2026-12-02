// Google Tag Manager, GA4 and Meta Pixel, started only after the visitor gives consent (same behaviour as the legacy
// public/index.html snippet). Nothing third-party loads, and no third-party cookie is set, while consent is "denied".
// GTM/GA4 automatic and history page views must stay OFF in the GTM container: pageView() below sends them.

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "G-HLZBK98VKV";
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-5RG2C86K";
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "1649253086912521";
/** Off in development so test traffic never reaches GA/Meta, unless NEXT_PUBLIC_ANALYTICS_IN_DEV=1. */
export const trackingEnabled = () => process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_ANALYTICS_IN_DEV === "1";

export type Consent = { analytics: boolean; advertising: boolean };
export const CONSENT_KEY = "ikx_consent_v1";
export const CONSENT_EVENT = "ikonix:attribution-consent"; // same event name as the legacy site
export const OPEN_SETTINGS_EVENT = "ikonix:cookie-settings";

type Fbq = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue: unknown[]; push: unknown; loaded: boolean; version: string };
type W = Window & { dataLayer: unknown[]; gtag: (...a: unknown[]) => void; fbq?: Fbq; _fbq?: Fbq } & Record<string, unknown>;
const w = () => window as unknown as W;

let googleLoaded = false, metaLoaded = false, initialised = false;
let current: Consent = { analytics: false, advertising: false };

function load(src: string) {
  const s = document.createElement("script");
  s.async = true; s.src = src;
  document.head.appendChild(s);
}

/** Consent Mode defaults: everything denied until the visitor chooses. Safe to call more than once. */
export function initTracking() {
  if (initialised || typeof window === "undefined") return;
  initialised = true;
  const win = w();
  win.dataLayer = win.dataLayer || [];
  // gtag must push the real `arguments` object, exactly like Google's snippet.
  // eslint-disable-next-line prefer-rest-params
  win.gtag = win.gtag || function gtag() { win.dataLayer.push(arguments); };
  win.gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
}

/** Applies a consent choice: updates Consent Mode and loads GTM/GA4 and the Meta Pixel the first time they are allowed. */
export function applyConsent(c: Consent) {
  if (typeof window === "undefined") return;
  initTracking();
  const win = w();
  const analytics = c.analytics, advertising = analytics && c.advertising;
  current = { analytics, advertising };
  try {
    win[`ga-disable-${GA_ID}`] = !analytics;
    win.gtag("consent", "update", {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: advertising ? "granted" : "denied",
      ad_user_data: advertising ? "granted" : "denied",
      ad_personalization: advertising ? "granted" : "denied",
    });
    if (!trackingEnabled()) return;
    if (analytics && !googleLoaded) {
      googleLoaded = true;
      win.gtag("js", new Date());
      win.gtag("config", GA_ID, { send_page_view: false, page_title: document.title });
      win.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      load(`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`);
      load(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);
    }
    if (advertising && !metaLoaded) {
      metaLoaded = true;
      if (!win.fbq) {
        const n = function (...a: unknown[]) { if (n.callMethod) n.callMethod(...a); else n.queue.push(a); } as Fbq;
        win.fbq = n; if (!win._fbq) win._fbq = n;
        n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
        load("https://connect.facebook.net/en_US/fbevents.js");
      }
      win.fbq!("init", META_PIXEL_ID);
    }
    if (win.fbq) win.fbq("consent", advertising ? "grant" : "revoke");
  } catch { /* tracking must never break the shop */ }
}

/** One page view per route change (GA4 via gtag, Meta via PageView). Only sends what the visitor allowed. */
export function pageView(location: string, referrer: string) {
  if (typeof window === "undefined" || !trackingEnabled()) return;
  const win = w();
  try {
    if (current.analytics && googleLoaded) win.gtag("event", "page_view", { page_location: location, page_referrer: referrer, page_title: document.title, send_to: GA_ID });
    if (current.advertising && win.fbq) win.fbq("track", "PageView");
  } catch { /* ignore */ }
}

/** For useSyncExternalStore: the raw saved choice ("" = none yet). Re-read when a choice is saved here or in another tab. */
export const consentSnapshot = () => { try { return localStorage.getItem(CONSENT_KEY) ?? ""; } catch { return ""; } };
export function subscribeConsent(cb: () => void) {
  window.addEventListener(CONSENT_EVENT, cb); window.addEventListener("storage", cb);
  return () => { window.removeEventListener(CONSENT_EVENT, cb); window.removeEventListener("storage", cb); };
}

export function parseConsent(raw: string | null): Consent | null {
  try {
    if (!raw) return null;
    const j = JSON.parse(raw) as Partial<Consent> & { at?: number };
    // Ask again after a year.
    if (!j.at || Date.now() - j.at > 365 * 86_400_000) return null;
    return { analytics: !!j.analytics, advertising: !!j.analytics && !!j.advertising };
  } catch { return null; }
}

export function saveConsent(c: Consent) {
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ ...c, at: Date.now() })); } catch { /* private mode */ }
  applyConsent(c);
  try { window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: { analyticsConsent: c.analytics ? "granted" : "denied", advertisingConsent: c.advertising ? "granted" : "denied" } })); } catch { /* ignore */ }
}
