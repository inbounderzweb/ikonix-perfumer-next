import { Schema, type InferSchemaType } from "mongoose";
import { ObjectId, defineModel } from "./_shared";

// ── Campaign visits: one row per landing on the site with UTM tags or an ad click id ──
// `visitorId` is a random first-party cookie (no personal data). It is tied to a user when they sign in, and to an order
// at checkout, which is how the admin "Campaign leads" page turns anonymous clicks into named leads.
const campaignVisitSchema = new Schema(
  {
    visitorId: { type: String, required: true, match: /^[A-Za-z0-9_-]{16,64}$/ },
    userId: { type: ObjectId, ref: "User", default: null },
    source: { type: String, required: true },
    medium: { type: String, required: true },
    campaign: { type: String, required: true },
    term: String,
    content: String,
    utmId: String,
    clickIds: { type: Schema.Types.Mixed, default: undefined }, // { fbclid, gclid, ... }
    landingPath: { type: String, required: true }, // path + query as landed on
    referrerHost: String, // host only, never the full referring URL
    device: { type: String, enum: ["mobile", "tablet", "desktop"], default: "desktop" },
    ipHash: String, // salted SHA-256: lets us spot repeat/bot traffic without keeping the IP
    userAgent: String,
    expiresAt: { type: Date, required: true }, // TTL: rows are purged automatically
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
campaignVisitSchema.index({ createdAt: -1 });
campaignVisitSchema.index({ visitorId: 1, createdAt: -1 });
campaignVisitSchema.index({ userId: 1, createdAt: -1 }, { partialFilterExpression: { userId: { $type: "objectId" } } });
campaignVisitSchema.index({ source: 1, medium: 1, campaign: 1, createdAt: -1 });
campaignVisitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export type CampaignVisitDoc = InferSchemaType<typeof campaignVisitSchema>;
export const CampaignVisit = defineModel("CampaignVisit", campaignVisitSchema, "campaign_visits");
