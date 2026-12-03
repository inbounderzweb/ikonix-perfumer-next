import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/auth/guard";
import { handle } from "@/server/auth/http";
import { assertSameOrigin } from "@/server/auth/request";
import { rateLimit } from "@/server/auth/rate-limit";
import { safeEqual } from "@/server/auth/crypto";
import { audit } from "@/server/admin/audit";
import { databaseBackupStream } from "@/server/admin/backup";

export const runtime = "nodejs";
export const maxDuration = 300;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Full database download. Needs a signed-in super admin AND the backup password (BACKUP_PASSWORD in .env). */
export function POST(req: Request) {
  return handle(async () => {
    assertSameOrigin(req);
    const admin = await requireAdmin("database.backup");
    const expected = process.env.BACKUP_PASSWORD;
    if (!expected) return fail("Backups are switched off: BACKUP_PASSWORD is not set on the server.", 503);
    if (!(await rateLimit(`db-backup:${admin.id}`, 5, 900))) return fail("Too many attempts. Try again in 15 minutes.", 429);
    const body = (await req.json().catch(() => null)) as { password?: unknown } | null;
    if (typeof body?.password !== "string" || !safeEqual(body.password, expected)) {
      await audit(admin, "database.backup.denied", "Database", "all");
      return fail("Wrong backup password.", 403);
    }
    const stream = await databaseBackupStream();
    await audit(admin, "database.backup.download", "Database", "all");
    const name = `ikonix-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.zip`;
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" },
    });
  });
}
