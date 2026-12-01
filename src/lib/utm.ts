// Campaign (UTM) parameters: parsing and clean-up. Pure, so the browser tracker and the server share one definition.

export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id"] as const;
/** Ad-platform click ids: they prove a paid click even when UTM tags are missing. */
export const CLICK_ID_KEYS = ["fbclid", "gclid", "gbraid", "wbraid", "ttclid", "msclkid"] as const;

export type Utm = { source: string; medium: string; campaign: string; term?: string; content?: string; utmId?: string; clickIds?: Partial<Record<(typeof CLICK_ID_KEYS)[number], string>> };

const clean = (v: string | null | undefined, max = 120) =>
  (v ?? "").normalize("NFKC").replace(/[\u0000-\u001f\u007f<>"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
/** Source and medium are grouped on, so "Meta", "meta " and "META" must be one value. */
const key = (v: string | null | undefined) => clean(v, 60).toLowerCase();

/** True when a URL carries anything worth recording. */
export const hasCampaign = (sp: URLSearchParams) => UTM_KEYS.some((k) => sp.get(k)) || CLICK_ID_KEYS.some((k) => sp.get(k));

/** Reads campaign data from a query string. Click ids without UTM tags are labelled with the platform they came from. */
export function parseUtm(sp: URLSearchParams): Utm | null {
  if (!hasCampaign(sp)) return null;
  const clickIds: Utm["clickIds"] = {};
  for (const k of CLICK_ID_KEYS) { const v = clean(sp.get(k), 200); if (v) clickIds[k] = v; }
  const inferred = clickIds.fbclid ? "meta" : clickIds.gclid || clickIds.gbraid || clickIds.wbraid ? "google" : clickIds.ttclid ? "tiktok" : clickIds.msclkid ? "bing" : "";
  const u: Utm = {
    source: key(sp.get("utm_source")) || inferred || "(not set)",
    medium: key(sp.get("utm_medium")) || (inferred ? "paid" : "(not set)"),
    campaign: clean(sp.get("utm_campaign")) || "(not set)",
  };
  const term = clean(sp.get("utm_term")), content = clean(sp.get("utm_content")), utmId = clean(sp.get("utm_id"), 60);
  if (term) u.term = term;
  if (content) u.content = content;
  if (utmId) u.utmId = utmId;
  if (Object.keys(clickIds).length) u.clickIds = clickIds;
  return u;
}

/** A campaign visit counts toward an order placed within this window (last campaign click wins). */
export const ATTRIBUTION_DAYS = 30;
export const VISITOR_COOKIE = "ikx_vid";
