import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, Pagination, Table, button, formatDate, formatINR, inputCls } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/auth/guard";
import { campaignLeads, campaignSummary, parseCampaignFilters } from "@/server/admin/campaigns";
import { pageParam, qs, sizeParam } from "@/server/admin/util";

export const metadata: Metadata = { title: "Campaign leads" };
const sel = `${inputCls} !w-auto`;
const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : "—");
const n = (x: number) => x.toLocaleString("en-IN");

export default async function CampaignLeadsPage({ searchParams }: PageProps<"/admin/campaigns">) {
  await requireAdminPage("marketing.read");
  const sp = await searchParams;
  const f = parseCampaignFilters(sp);
  const page = pageParam(sp.page);
  const size = sizeParam(sp.size, 25);
  const [sum, leads] = await Promise.all([campaignSummary(f), campaignLeads(f, page, size)]);

  const base = { from: f.from, to: f.to, source: f.source, medium: f.medium, campaign: f.campaign, q: f.q, view: f.view === "all" ? "all" : "", size: size === 25 ? "" : size };
  const url = (o: Record<string, string | number | undefined>) => `/admin/campaigns?${qs({ ...base, ...o })}`;
  const exportUrl = `/api/admin/campaigns/export?${qs(base)}`;
  const pick = (r: { source: string; medium: string; campaign: string }) => url({ source: r.source, medium: r.medium, campaign: r.campaign, page: undefined });
  const filtered = f.source || f.medium || f.campaign;

  return (
    <>
      <PageHeader title="Campaign leads" subtitle={`People who reached the site from marketing campaigns (UTM links and ad clicks) · ${f.from || "start"} to ${f.to || "today"}`}
        actions={<a href={exportUrl} className={button("secondary")}>Export CSV</a>} />

      <form className="mb-5 flex flex-wrap items-end gap-2" role="search">
        <label className="flex items-center gap-1 text-xs text-a-muted">From<input type="date" name="from" defaultValue={f.from} className={sel} /></label>
        <label className="flex items-center gap-1 text-xs text-a-muted">To<input type="date" name="to" defaultValue={f.to} className={sel} /></label>
        <select name="source" defaultValue={f.source} aria-label="Source" className={sel}><option value="">All sources</option>{sum.options.source.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="medium" defaultValue={f.medium} aria-label="Medium" className={sel}><option value="">All mediums</option>{sum.options.medium.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="campaign" defaultValue={f.campaign} aria-label="Campaign" className={sel}><option value="">All campaigns</option>{sum.options.campaign.map((s) => <option key={s}>{s}</option>)}</select>
        <input name="q" defaultValue={f.q} placeholder="Name, mobile or email" aria-label="Search leads" className={`${inputCls} max-w-[14rem]`} />
        {f.view === "all" && <input type="hidden" name="view" value="all" />}
        <button className={button("secondary")}>Apply</button>
        {(filtered || f.q) && <Link href={url({ source: "", medium: "", campaign: "", q: "", page: undefined })} className="px-2 py-2 text-sm text-a-muted underline">Clear filters</Link>}
      </form>

      <div className="mb-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {([
          ["Campaign visits", n(sum.visits), "Landings with UTM tags or an ad click id"],
          ["Unique visitors", n(sum.visitors), "Distinct browsers"],
          ["Leads", n(sum.leads), `Signed in or ordered · ${pct(sum.leads, sum.visitors)} of visitors`],
          ["Paid orders", n(sum.orders), "Placed within 30 days of a campaign click"],
          ["Revenue", formatINR(sum.revenue), sum.orders ? `Avg ${formatINR(Math.round(sum.revenue / sum.orders))} per order` : "From paid orders"],
        ] as const).map(([label, value, hint]) => (
          <Card key={label}><div className="p-4"><p className="text-xs text-a-muted">{label}</p><p className="text-2xl font-semibold">{value}</p><p className="mt-1 text-xs text-a-muted">{hint}</p></div></Card>
        ))}
      </div>

      <Card title="Campaigns" className="mb-5">
        <Table head={["Source", "Medium", "Campaign", "Visits", "Visitors", "Leads", "Lead rate", "Paid orders", "Revenue", "Last visit"]}
          empty={sum.rows.length ? undefined : "No campaign visits in this period yet. Visits appear here once someone opens a link with utm_source / utm_medium / utm_campaign."}>
          {sum.rows.map((r) => (
            <tr key={`${r.source}|${r.medium}|${r.campaign}`}>
              <td className="font-medium"><Link href={pick(r)} className="text-a-accent underline">{r.source}</Link></td>
              <td>{r.medium}</td>
              <td className="max-w-[16rem] break-words">{r.campaign}</td>
              <td>{n(r.visits)}</td><td>{n(r.visitors)}</td><td>{n(r.leads)}</td><td>{pct(r.leads, r.visitors)}</td>
              <td>{n(r.orders)}</td><td>{formatINR(r.revenue)}</td>
              <td className="text-a-muted">{r.visits ? formatDate(r.lastAt) : "earlier click"}</td>
            </tr>
          ))}
        </Table>
      </Card>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{f.view === "all" ? "All campaign visitors" : "Leads"} <span className="text-sm font-normal text-a-muted">({n(leads.total)})</span></h2>
        <nav className="flex gap-2" aria-label="Who to list">
          <Link href={url({ view: "", page: undefined })} className={button(f.view === "leads" ? "primary" : "secondary", "!py-1")}>Named leads</Link>
          <Link href={url({ view: "all", page: undefined })} className={button(f.view === "all" ? "primary" : "secondary", "!py-1")}>Include anonymous visitors</Link>
        </nav>
      </div>
      <Table head={["Lead", "Contact", "First campaign", "Landing page", "Visits", "First / last visit", "Paid orders", "Spend"]}
        empty={leads.rows.length ? undefined : f.view === "leads" ? "No named leads yet. A campaign visitor becomes a lead when they sign in or place an order." : "No campaign visitors match."}>
        {leads.rows.map((l) => (
          <tr key={l.visitorId}>
            <td className="font-medium">
              {l.userId ? <Link href={`/admin/customers/${l.userId}`} className="text-a-accent underline">{l.name || "No name yet"}</Link> : l.name || <span className="text-a-muted">Anonymous visitor</span>}
              <span className="mt-1 block"><Badge tone={l.kind === "customer" ? "ok" : l.kind === "guest buyer" ? "warn" : "neutral"}>{l.kind}</Badge></span>
            </td>
            <td className="text-sm">{l.mobile || "—"}{l.email && <span className="block text-xs text-a-muted">{l.email}</span>}</td>
            <td className="text-sm">
              <span className="font-medium">{l.source}</span> / {l.medium}
              <span className="block max-w-[14rem] break-words text-xs text-a-muted">{l.campaign}{l.content && ` · ${l.content}`}{l.term && ` · ${l.term}`}</span>
              {l.campaigns.length > 1 && <span className="block text-xs text-a-muted">+{l.campaigns.length - 1} more campaign{l.campaigns.length > 2 ? "s" : ""}</span>}
            </td>
            <td className="max-w-[14rem] truncate text-xs text-a-muted" title={l.landingPath}>{l.landingPath.split("?")[0]}<span className="block">{l.device}{l.referrerHost && ` · via ${l.referrerHost}`}</span></td>
            <td>{l.visits}</td>
            <td className="text-xs text-a-muted">{formatDate(l.firstAt)}<span className="block">{formatDate(l.lastAt)}</span></td>
            <td>{l.orders}{l.lastOrder && <Link href={`/admin/orders/${l.lastOrder}`} className="block text-xs text-a-accent underline">{l.lastOrder}</Link>}</td>
            <td>{l.spend ? formatINR(l.spend) : "—"}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.max(1, Math.ceil(leads.total / size))} total={leads.total} size={size} href={(p) => url({ page: p })} sizeHref={(s) => url({ size: s === 25 ? "" : s, page: undefined })} />
      <p className="mt-6 text-xs text-a-muted">
        How it works: a visit is recorded when someone opens the site from a link with UTM tags (e.g. <code>?utm_source=meta&amp;utm_medium=cpm&amp;utm_campaign=promo</code>) or an ad click id (fbclid, gclid).
        It is tied to the customer when they sign in, and an order placed within 30 days of the click is credited to that campaign (last click wins). Visit records are kept for 400 days.
      </p>
    </>
  );
}
