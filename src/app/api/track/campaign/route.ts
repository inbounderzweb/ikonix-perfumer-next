import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientMeta } from "@/server/auth/request";
import { handle } from "@/server/auth/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { getCustomer } from "@/server/auth/customer-session";
import { recordCampaignVisit } from "@/server/marketing/campaigns";
import { parseUtm } from "@/lib/utm";

export const runtime = "nodejs";
const body = z.object({ url: z.string().max(2000), referrer: z.string().max(1000).optional() });

/** Beacon from the store's CampaignTracker when a page is opened with UTM tags or an ad click id. */
export function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const p = body.safeParse(await req.json().catch(() => null));
    if (!p.success) return NextResponse.json({ ok: false }, { status: 400 });
    let url: URL;
    try { url = new URL(p.data.url, "http://x"); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
    const utm = parseUtm(url.searchParams);
    if (!utm) return NextResponse.json({ ok: true, recorded: false });
    const { ip, userAgent } = await clientMeta();
    if (!(await rateLimit(`utm:${ip}`, 30, 600))) return NextResponse.json({ ok: true, recorded: false });
    const me = await getCustomer();
    const r = await recordCampaignVisit(utm, { landingPath: `${url.pathname}${url.search}`, referrer: p.data.referrer, ip, userAgent, userId: me?.id ?? null });
    return NextResponse.json({ ok: true, ...r }, { headers: { "Cache-Control": "no-store" } });
  });
}
