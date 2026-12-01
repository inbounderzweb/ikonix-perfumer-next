import { NextResponse } from "next/server";
import { getCustomer } from "@/server/auth/customer-session";
import { wishlistEntries } from "@/server/customer/wishlist";

/** Product pages are cached/static, so the heart's state is fetched client-side from this per-user endpoint. */
export async function GET() {
  const c = await getCustomer();
  if (!c) return NextResponse.json({ signedIn: false, ids: [], items: [] }, { headers: { "Cache-Control": "private, no-store" } });
  const items = await wishlistEntries(c.id);
  return NextResponse.json({ signedIn: true, ids: items.map((i) => i.productId), items }, { headers: { "Cache-Control": "private, no-store" } });
}
