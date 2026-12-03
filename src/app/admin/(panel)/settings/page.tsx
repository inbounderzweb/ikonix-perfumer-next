import type { Metadata } from "next";
import { DatabaseBackup } from "@/components/admin/database-backup";
import { PageHeader } from "@/components/admin/ui";
import { requireAdminPage } from "@/server/auth/guard";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireAdminPage("database.backup");
  return (
    <>
      <PageHeader title="Settings" />
      <DatabaseBackup />
    </>
  );
}
