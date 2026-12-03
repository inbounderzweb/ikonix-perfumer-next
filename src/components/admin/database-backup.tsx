"use client";

import { useState } from "react";
import { Card, Field, Notice, button, inputCls } from "./ui";

export function DatabaseBackup() {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);

  async function download(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/backup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setResult({ tone: "danger", text: body?.error ?? (res.status === 401 ? "Your session ended. Sign in again." : "Backup failed.") });
        return;
      }
      const blob = await res.blob(); // rejects if the server stops part-way
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "ikonix-backup.zip";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setPassword("");
      setResult({ tone: "ok", text: `Downloaded ${name}. Check your Downloads folder.` });
    } catch {
      setResult({ tone: "danger", text: "The download was interrupted. Please try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <Card title="Database backup">
      <form className="max-w-md space-y-4" onSubmit={download}>
        <p className="text-sm text-a-muted">Downloads every database record to this computer as one ZIP file. Extract it to get a separate JSON file for each collection. Image files are not included, only their links.</p>
        <Notice tone="warn">The file contains customer details, orders, payment records and password hashes. Keep it private and do not email or share it.</Notice>
        <Field label="Backup password" htmlFor="backup-password">
          <input id="backup-password" type="password" required autoComplete="off" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {result && <Notice tone={result.tone}>{result.text}</Notice>}
        <button className={button("primary")} disabled={pending || !password}>{pending ? "Preparing backup…" : "Download backup"}</button>
      </form>
    </Card>
  );
}
