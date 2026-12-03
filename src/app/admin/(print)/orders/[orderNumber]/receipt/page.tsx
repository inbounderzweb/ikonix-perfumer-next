import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintReceiptButton } from "@/components/admin/print-receipt-button";
import { requireAdminPage } from "@/server/auth/guard";
import { getOrderForStaff } from "@/server/customer/orders";
import { hasReceipt } from "@/lib/receipt";

export const metadata: Metadata = { title: "Receipt" };

const inr = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(paise / 100);
const label = (s: string) => s.replace(/_/g, " ").toLowerCase();

/** Printable receipt for staff. Same content and paid-only rule as the customer's PDF invoice. */
export default async function ReceiptPage({ params }: PageProps<"/admin/orders/[orderNumber]/receipt">) {
  await requireAdminPage("orders.read");
  const { orderNumber } = await params;
  const o = await getOrderForStaff(orderNumber);
  if (!o) notFound();
  const paid = hasReceipt(o.payment.status);

  return (
    <div className="min-h-screen bg-neutral-100 py-8 text-neutral-900 print:bg-white print:py-0">
      <style>{"@page { size: A4; margin: 14mm; } @media print { .admin-root { background: #fff !important; } }"}</style>
      <main className="mx-auto max-w-[760px] rounded-xl bg-white p-10 shadow print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        {paid && <PrintReceiptButton />}
        {!paid ? (
          <p className="text-sm">No receipt for {o.orderNumber}: payment is {label(o.payment.status)}. Receipts are available for paid orders only.</p>
        ) : (
          <>
            <header className="flex items-start justify-between gap-6 border-b border-neutral-300 pb-5">
              <div>
                <p className="text-2xl font-bold tracking-wide">IKONIX PERFUMER</p>
                <p className="mt-1 text-xs uppercase tracking-widest text-neutral-500">Tax invoice / receipt</p>
              </div>
              <div className="text-right text-sm">
                <p className="font-semibold">{o.orderNumber}</p>
                <p className="text-neutral-600">{new Date(o.placedAt).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })}</p>
              </div>
            </header>

            <section className="grid grid-cols-2 gap-6 py-5 text-sm">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Billed / shipped to</p>
                <p className="font-medium">{o.address.name}</p>
                {o.address.lines.map((l, i) => <p key={i}>{l}</p>)}
                <p>{o.address.city}, {o.address.state} {o.address.postalCode}</p>
                <p>{o.address.phone}</p>
              </div>
              <div className="text-right">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Payment</p>
                <p className="capitalize">{label(o.payment.status)}</p>
                {o.payment.method && <p>{o.payment.method}{o.payment.methodDetail ? ` (${o.payment.methodDetail})` : ""}</p>}
                {o.payment.transactionId && <p className="break-all font-mono text-xs">{o.payment.transactionId}</p>}
              </div>
            </section>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-neutral-300 bg-neutral-100 text-left text-xs uppercase tracking-wide text-neutral-600 print:bg-transparent">
                  <th className="py-2 pl-2 font-semibold">Item</th>
                  <th className="py-2 text-right font-semibold">Qty</th>
                  <th className="py-2 text-right font-semibold">Price</th>
                  <th className="py-2 pr-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                {o.items.map((i, k) => (
                  <tr key={k} className="border-b border-neutral-200 align-top">
                    <td className="py-2 pl-2">{i.name} <span className="text-neutral-500">({i.variant})</span>{!!i.free && <span className="block text-xs text-neutral-500">+ {i.free} free</span>}</td>
                    <td className="py-2 text-right">{i.qty}</td>
                    <td className="py-2 text-right">{inr(i.unit)}</td>
                    <td className="py-2 pr-2 text-right">{inr(i.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <dl className="ml-auto mt-4 w-72 space-y-1 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(o.subtotal)}</dd></div>
              {!!o.discount && <div className="flex justify-between"><dt>Discount{o.coupon ? ` (${o.coupon})` : ""}</dt><dd>− {inr(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Shipping ({o.shippingMethod})</dt><dd>{o.shipping ? inr(o.shipping) : "Free"}</dd></div>
              {!!o.packing && <div className="flex justify-between"><dt>Packing</dt><dd>{inr(o.packing)}</dd></div>}
              {!!o.tax && <div className="flex justify-between"><dt>Tax</dt><dd>{inr(o.tax)}</dd></div>}
              <div className="flex justify-between border-t border-neutral-400 pt-1 text-base font-bold"><dt>Total paid</dt><dd>{inr(o.total)}</dd></div>
            </dl>

            <p className="mt-10 text-xs text-neutral-500">Prices are inclusive of applicable taxes. This is a computer-generated document.</p>
          </>
        )}
      </main>
    </div>
  );
}
