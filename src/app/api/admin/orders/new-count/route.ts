import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth/guard";
import { handle } from "@/server/auth/http";
import { countNewOrders } from "@/server/admin/new-orders";

export const runtime = "nodejs";

/** Polled by the admin menu to keep the new-orders badge current. */
export function GET() {
  return handle(async () => {
    const admin = await requireAdmin("orders.read");
    return NextResponse.json({ count: await countNewOrders(admin.id) }, { headers: { "cache-control": "no-store" } });
  });
}
