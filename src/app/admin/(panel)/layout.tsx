import { cookies } from "next/headers";
import { AdminShell, type NavItem } from "@/components/admin/shell";
import { requireAdminPage } from "@/server/auth/guard";
import type { Permission } from "@/server/auth/permissions";
import { THEME_COOKIE, parseTheme } from "@/lib/admin-theme";
import { countNewOrders } from "@/server/admin/new-orders";

const NAV: (NavItem & { perm: Permission })[] = [
  { href: "/admin", label: "Dashboard", icon: "home", exact: true, perm: "dashboard.view" },
  { href: "/admin/products", label: "Products", icon: "box", perm: "products.read" },
  { href: "/admin/media", label: "Media library", icon: "image", perm: "media.read" },
  { href: "/admin/banners", label: "Popup banner", icon: "tag", perm: "promotions.write" },
  { href: "/admin/offers", label: "Offers", icon: "tag", perm: "promotions.write" },
  { href: "/admin/orders", label: "Orders", icon: "cart", perm: "orders.read", badge: "newOrders" },
  { href: "/admin/delivery", label: "Delivery", icon: "truck", perm: "delivery.read" },
  { href: "/admin/tracking", label: "Shipment tracking", icon: "truck", perm: "orders.read" },
  { href: "/admin/settings/shipping/india-post", label: "India Post settings", icon: "shield", perm: "tracking.configure" },
  { href: "/admin/customers", label: "Customers", icon: "users", perm: "customers.read" },
  { href: "/admin/campaigns", label: "Campaign leads", icon: "tag", perm: "marketing.read" },
  { href: "/admin/reports", label: "Reports", icon: "log", exact: true, perm: "dashboard.view" },
  { href: "/admin/reports/sales", label: "Sales report", icon: "cart", perm: "orders.read" },
  { href: "/admin/reports/otp", label: "OTP usage", icon: "shield", perm: "customers.read" },
  { href: "/admin/staff", label: "Staff & roles", icon: "shield", perm: "staff.manage" },
  { href: "/admin/audit", label: "Audit log", icon: "log", perm: "audit.read" },
  { href: "/admin/settings", label: "Settings", icon: "shield", exact: true, perm: "database.backup" },
];

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdminPage();
  const nav = NAV.filter((n) => admin.permissions.has(n.perm)).map((n) => ({ href: n.href, label: n.label, icon: n.icon, exact: n.exact, badge: n.badge }));
  const newOrders = admin.permissions.has("orders.read") ? await countNewOrders(admin.id).catch(() => null) : null;
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <AdminShell nav={nav} user={{ name: admin.name, email: admin.email, roles: admin.roleKeys }} initialTheme={theme} initialNewOrders={newOrders}>
      {children}
    </AdminShell>
  );
}
