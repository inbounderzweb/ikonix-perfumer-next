import { requireAdmin } from "@/server/auth/guard";
import { handle } from "@/server/auth/http";
import { campaignLeads, parseCampaignFilters } from "@/server/admin/campaigns";

export const runtime = "nodejs";
const MAX_ROWS = 20_000;
/** Spreadsheet formula injection guard: a cell starting with = + - @ is read as a formula by Excel/Sheets. */
const cell = (v: unknown) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const ist = (d?: Date) => (d ? new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(d) : "");

export function GET(req: Request) {
  return handle(async () => {
    await requireAdmin("marketing.read");
    const f = parseCampaignFilters(Object.fromEntries(new URL(req.url).searchParams));
    const { rows } = await campaignLeads(f, 1, MAX_ROWS, MAX_ROWS);
    const head = ["Name", "Mobile", "Email", "Type", "UTM source", "UTM medium", "UTM campaign", "UTM content", "UTM term", "All campaigns", "Landing page", "Device", "Referrer", "Visits", "First visit (IST)", "Last visit (IST)", "Paid orders", "Spend (INR)", "Last order", "Signed up (IST)"];
    const lines = [head.join(",")];
    for (const l of rows) lines.push([l.name, l.mobile, l.email, l.kind, l.source, l.medium, l.campaign, l.content, l.term, l.campaigns.join(" | "), l.landingPath, l.device, l.referrerHost, l.visits, ist(l.firstAt), ist(l.lastAt), l.orders, (l.spend / 100).toFixed(2), l.lastOrder, ist(l.signedUpAt)].map(cell).join(","));
    return new Response(lines.join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="campaign-leads-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
  });
}
