import "server-only";
import { cookies } from "next/headers";
import { Types } from "mongoose";
import { db } from "@/server/db";
import { CampaignVisit } from "@/server/models";
import { randomToken, sha256 } from "@/server/auth/crypto";
import { ATTRIBUTION_DAYS, VISITOR_COOKIE, type Utm } from "@/lib/utm";

const DAY = 86_400_000;
const RETAIN_DAYS = 400; // visit rows are purged after this (TTL index)
const COOKIE_DAYS = 400; // browsers cap cookie lifetime at ~400 days
const visitorRe = /^[A-Za-z0-9_-]{16,64}$/;

/** The browser's anonymous visitor id, if it has one. */
export async function currentVisitorId(): Promise<string | null> {
  const v = (await cookies()).get(VISITOR_COOKIE)?.value;
  return v && visitorRe.test(v) ? v : null;
}

/** Reuses the visitor id or issues one (Route Handler / Server Action only: it may set a cookie). */
async function ensureVisitorId(): Promise<string> {
  const existing = await currentVisitorId();
  if (existing) return existing;
  const id = randomToken(18);
  (await cookies()).set(VISITOR_COOKIE, id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: COOKIE_DAYS * 86_400 });
  return id;
}

const deviceOf = (ua: string): "mobile" | "tablet" | "desktop" => (/iPad|Tablet|Nexus 7|SM-T/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop");
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|preview|headless|lighthouse/i;

/** Stores one campaign landing. The same visitor reloading the same tagged URL within 30 minutes counts once. */
export async function recordCampaignVisit(u: Utm, meta: { landingPath: string; referrer?: string; ip: string; userAgent: string; userId?: string | null }): Promise<{ recorded: boolean }> {
  if (BOT.test(meta.userAgent)) return { recorded: false };
  const visitorId = await ensureVisitorId();
  await db();
  const recent = await CampaignVisit.exists({ visitorId, source: u.source, medium: u.medium, campaign: u.campaign, content: u.content, createdAt: { $gt: new Date(Date.now() - 30 * 60_000) } });
  if (recent) {
    if (meta.userId) await CampaignVisit.updateOne({ _id: recent._id, userId: null }, { userId: new Types.ObjectId(meta.userId) });
    return { recorded: false };
  }
  let referrerHost: string | undefined;
  try { referrerHost = meta.referrer ? new URL(meta.referrer).hostname.slice(0, 120) : undefined; } catch { /* not a URL */ }
  const salt = process.env.SESSION_SECRET || process.env.OTP_PEPPER || "ikx";
  await CampaignVisit.create({
    visitorId, userId: meta.userId ? new Types.ObjectId(meta.userId) : null,
    source: u.source, medium: u.medium, campaign: u.campaign, term: u.term, content: u.content, utmId: u.utmId, clickIds: u.clickIds,
    landingPath: meta.landingPath.slice(0, 500), referrerHost, device: deviceOf(meta.userAgent),
    ipHash: meta.ip && meta.ip !== "unknown" ? sha256(`${salt}|${meta.ip}`).slice(0, 32) : undefined,
    userAgent: meta.userAgent.slice(0, 300), expiresAt: new Date(Date.now() + RETAIN_DAYS * DAY),
  });
  return { recorded: true };
}

/** After sign-in: this browser's earlier anonymous campaign visits now belong to the user. Never fails a login. */
export async function linkVisitorToUser(userId: Types.ObjectId | string): Promise<void> {
  try {
    const visitorId = await currentVisitorId();
    if (!visitorId) return;
    await db();
    await CampaignVisit.updateMany({ visitorId, userId: null }, { $set: { userId: new Types.ObjectId(String(userId)) } });
  } catch (e) { console.error("[campaign] link visitor failed:", (e as Error).message); }
}

export type OrderAttribution = { visitorId: string; visitId: Types.ObjectId; source: string; medium: string; campaign: string; term?: string; content?: string; landedAt: Date };

/** Checkout: the latest campaign click by this browser (or this signed-in user) in the attribution window, if any. */
export async function attributionForCheckout(userId: string | null): Promise<OrderAttribution | undefined> {
  try {
    const visitorId = await currentVisitorId();
    if (!visitorId && !userId) return undefined;
    await db();
    const or: Record<string, unknown>[] = [];
    if (visitorId) or.push({ visitorId });
    if (userId) or.push({ userId: new Types.ObjectId(userId) });
    const v = (await CampaignVisit.findOne({ $or: or, createdAt: { $gt: new Date(Date.now() - ATTRIBUTION_DAYS * DAY) } }).sort({ createdAt: -1 }).lean()) as unknown as
      { _id: Types.ObjectId; visitorId: string; source: string; medium: string; campaign: string; term?: string; content?: string; createdAt: Date } | null;
    if (!v) return undefined;
    if (userId && visitorId) await CampaignVisit.updateMany({ visitorId, userId: null }, { $set: { userId: new Types.ObjectId(userId) } });
    return { visitorId: v.visitorId, visitId: v._id, source: v.source, medium: v.medium, campaign: v.campaign, term: v.term, content: v.content, landedAt: v.createdAt };
  } catch (e) {
    console.error("[campaign] attribution failed:", (e as Error).message);
    return undefined; // attribution is never allowed to block a sale
  }
}
