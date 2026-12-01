import "server-only";
import { Types, type PipelineStage } from "mongoose";
import { db } from "@/server/db";
import { CampaignVisit, Order } from "@/server/models";
import { escapeRe } from "@/server/admin/products";
import { dateRange, one } from "@/server/admin/util";

const PAID = ["CAPTURED", "PARTIALLY_REFUNDED"];
type SP = Record<string, string | string[] | undefined>;

export type CampaignFilters = { from: string; to: string; source: string; medium: string; campaign: string; q: string; view: "leads" | "all" };

const istDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
/** Defaults to the last 30 days (India time). Values are only ever used as exact matches, never as operators. */
export function parseCampaignFilters(sp: SP): CampaignFilters {
  const has = (k: string) => Object.hasOwn(sp, k);
  const str = (k: string, max = 120) => one(sp[k]).trim().slice(0, max);
  return {
    from: has("from") ? str("from", 10) : istDay(new Date(Date.now() - 29 * 86_400_000)),
    to: has("to") ? str("to", 10) : istDay(new Date()),
    source: str("source"), medium: str("medium"), campaign: str("campaign"), q: str("q", 60),
    view: one(sp.view) === "all" ? "all" : "leads",
  };
}

function visitMatch(f: CampaignFilters): Record<string, unknown> {
  const m: Record<string, unknown> = {};
  const r = dateRange(f.from, f.to);
  if (r) m.createdAt = r;
  if (f.source) m.source = f.source;
  if (f.medium) m.medium = f.medium;
  if (f.campaign) m.campaign = f.campaign;
  return m;
}
function orderMatch(f: CampaignFilters): Record<string, unknown> {
  const m: Record<string, unknown> = { "attribution.source": { $type: "string" }, paymentStatus: { $in: PAID } };
  const r = dateRange(f.from, f.to);
  if (r) m.placedAt = r;
  if (f.source) m["attribution.source"] = f.source;
  if (f.medium) m["attribution.medium"] = f.medium;
  if (f.campaign) m["attribution.campaign"] = f.campaign;
  return m;
}

export type CampaignRow = { source: string; medium: string; campaign: string; visits: number; visitors: number; leads: number; orders: number; revenue: number; firstAt: Date; lastAt: Date };
export type CampaignSummary = { visits: number; visitors: number; leads: number; orders: number; revenue: number; rows: CampaignRow[]; options: { source: string[]; medium: string[]; campaign: string[] } };

/** Totals and the per-campaign table. A lead = a campaign visitor we can name: they signed in, or they placed an order. */
export async function campaignSummary(f: CampaignFilters): Promise<CampaignSummary> {
  await db();
  const vm = visitMatch(f);
  type VG = { _id: { s: string; m: string; c: string }; visits: number; visitors: string[]; known: string[]; firstAt: Date; lastAt: Date };
  type OG = { _id: { s: string; m: string; c: string }; orders: number; revenue: number; buyers: string[] };
  const [vg, og, opts] = await Promise.all([
    CampaignVisit.aggregate<VG>([
      { $match: vm },
      { $group: { _id: { s: "$source", m: "$medium", c: "$campaign" }, visits: { $sum: 1 }, visitors: { $addToSet: "$visitorId" }, known: { $addToSet: { $cond: [{ $ne: ["$userId", null] }, "$visitorId", "$$REMOVE"] } }, firstAt: { $min: "$createdAt" }, lastAt: { $max: "$createdAt" } } },
    ]),
    Order.aggregate<OG>([
      { $match: orderMatch(f) },
      { $group: { _id: { s: "$attribution.source", m: "$attribution.medium", c: "$attribution.campaign" }, orders: { $sum: 1 }, revenue: { $sum: "$grandTotal" }, buyers: { $addToSet: "$attribution.visitorId" } } },
    ]),
    CampaignVisit.aggregate<{ _id: null; source: string[]; medium: string[]; campaign: string[] }>([
      { $match: dateRange(f.from, f.to) ? { createdAt: dateRange(f.from, f.to) } : {} },
      { $group: { _id: null, source: { $addToSet: "$source" }, medium: { $addToSet: "$medium" }, campaign: { $addToSet: "$campaign" } } },
    ]),
  ]);
  const k = (x: { s: string; m: string; c: string }) => `${x.s}\u0000${x.m}\u0000${x.c}`;
  const orders = new Map(og.map((o) => [k(o._id), o]));
  const allVisitors = new Set<string>(), allLeads = new Set<string>();
  const rows: CampaignRow[] = vg.map((v) => {
    const o = orders.get(k(v._id));
    const leads = new Set([...v.known, ...(o?.buyers ?? [])]);
    v.visitors.forEach((x) => allVisitors.add(x)); leads.forEach((x) => allLeads.add(x));
    return { source: v._id.s, medium: v._id.m, campaign: v._id.c, visits: v.visits, visitors: v.visitors.length, leads: leads.size, orders: o?.orders ?? 0, revenue: o?.revenue ?? 0, firstAt: v.firstAt, lastAt: v.lastAt };
  });
  // Orders in the period from a click made before the period still count for their campaign.
  for (const o of og) if (!vg.some((v) => k(v._id) === k(o._id))) {
    o.buyers.forEach((x) => allLeads.add(x));
    rows.push({ source: o._id.s, medium: o._id.m, campaign: o._id.c, visits: 0, visitors: 0, leads: o.buyers.length, orders: o.orders, revenue: o.revenue, firstAt: new Date(0), lastAt: new Date(0) });
  }
  rows.sort((a, b) => b.revenue - a.revenue || b.visits - a.visits);
  const sorted = (a?: string[]) => [...(a ?? [])].sort((x, y) => x.localeCompare(y));
  return {
    visits: vg.reduce((n, v) => n + v.visits, 0), visitors: allVisitors.size, leads: allLeads.size,
    orders: og.reduce((n, o) => n + o.orders, 0), revenue: og.reduce((n, o) => n + o.revenue, 0), rows,
    options: { source: sorted(opts[0]?.source), medium: sorted(opts[0]?.medium), campaign: sorted(opts[0]?.campaign) },
  };
}

export type Lead = {
  visitorId: string; userId: string | null; name: string; mobile: string; email: string; kind: "customer" | "guest buyer" | "anonymous";
  source: string; medium: string; campaign: string; term?: string; content?: string; landingPath: string; device: string; referrerHost?: string;
  campaigns: string[]; visits: number; firstAt: Date; lastAt: Date; orders: number; spend: number; lastOrder?: string; signedUpAt?: Date;
};

/** One row per visitor (browser) who came from a campaign in the period, newest first, with who they are and what they bought. */
export async function campaignLeads(f: CampaignFilters, page: number, size: number, max?: number): Promise<{ total: number; rows: Lead[] }> {
  await db();
  const search = f.q ? new RegExp(escapeRe(f.q.replace(/[\s-]/g, "")), "i") : null;
  const pipeline: PipelineStage[] = [
    { $match: visitMatch(f) },
    { $sort: { createdAt: 1 } },
    { $group: {
      _id: "$visitorId", userId: { $max: "$userId" }, visits: { $sum: 1 }, firstAt: { $first: "$createdAt" }, lastAt: { $last: "$createdAt" },
      first: { $first: { source: "$source", medium: "$medium", campaign: "$campaign", term: "$term", content: "$content", landingPath: "$landingPath", device: "$device", referrerHost: "$referrerHost" } },
      campaigns: { $addToSet: "$campaign" },
    } },
    { $lookup: { from: "orders", localField: "_id", foreignField: "attribution.visitorId", pipeline: [
      { $sort: { placedAt: -1 } },
      { $project: { orderNumber: 1, paymentStatus: 1, grandTotal: 1, contact: 1, placedAt: 1 } },
    ], as: "orders" } },
    { $lookup: { from: "users", localField: "userId", foreignField: "_id", pipeline: [{ $project: { name: 1, mobile: 1, email: 1, createdAt: 1 } }], as: "user" } },
    { $set: { user: { $first: "$user" }, lastContact: { $first: "$orders.contact" }, paid: { $filter: { input: "$orders", cond: { $in: ["$$this.paymentStatus", PAID] } } } } },
    { $set: {
      name: { $ifNull: ["$user.name", { $ifNull: ["$lastContact.name", ""] }] },
      mobile: { $ifNull: ["$user.mobile", { $ifNull: ["$lastContact.phone", ""] }] },
      email: { $ifNull: ["$user.email", { $ifNull: ["$lastContact.email", ""] }] },
    } },
    { $set: { kind: { $cond: [{ $ifNull: ["$user", false] }, "customer", { $cond: [{ $gt: [{ $size: "$orders" }, 0] }, "guest buyer", "anonymous"] }] } } },
    ...(f.view === "leads" ? [{ $match: { kind: { $ne: "anonymous" } } } as PipelineStage] : []),
    ...(search ? [{ $match: { $or: [{ name: search }, { mobile: search }, { email: search }] } } as PipelineStage] : []),
    { $sort: { lastAt: -1, _id: 1 } },
    { $facet: {
      total: [{ $count: "n" }],
      rows: [{ $skip: (page - 1) * size }, { $limit: max ?? size }, { $project: { orders: 0, lastContact: 0 } }],
    } },
  ];
  type R = { _id: string; userId: Types.ObjectId | null; visits: number; firstAt: Date; lastAt: Date; first: Omit<Lead, "visitorId">; campaigns: string[]; user?: { createdAt?: Date }; paid: { orderNumber: string; grandTotal: number }[]; name: string; mobile: string; email: string; kind: Lead["kind"] };
  const [out] = await CampaignVisit.aggregate<{ total: { n: number }[]; rows: R[] }>(pipeline);
  return {
    total: out?.total[0]?.n ?? 0,
    rows: (out?.rows ?? []).map((r) => ({
      visitorId: r._id, userId: r.userId ? String(r.userId) : null, name: r.name, mobile: r.mobile, email: r.email, kind: r.kind,
      source: r.first.source, medium: r.first.medium, campaign: r.first.campaign, term: r.first.term, content: r.first.content, landingPath: r.first.landingPath, device: r.first.device, referrerHost: r.first.referrerHost,
      campaigns: r.campaigns, visits: r.visits, firstAt: r.firstAt, lastAt: r.lastAt,
      orders: r.paid.length, spend: r.paid.reduce((n, o) => n + o.grandTotal, 0), lastOrder: r.paid[0]?.orderNumber, signedUpAt: r.user?.createdAt,
    })),
  };
}
