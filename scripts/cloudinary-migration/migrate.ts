// Moves images from the OLD Cloudinary account to the new one. The old account is only ever read.
//
//   npm run cloudinary:copy                 copy every ikonix/* image (same public id) and compare bytes
//   npm run cloudinary:links                PREVIEW which database links would change (writes nothing)
//   npm run cloudinary:links -- --apply     change those links, journalling every old value first
//   npm run cloudinary:rollback -- <journal.json>   put the old links back
//
// .env: CLOUDINARY_* = new account, OLD_CLOUDINARY_* = old account. Every command is safe to re-run.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { v2 as cloudinary } from "cloudinary";
import mongoose from "mongoose";

loadEnvConfig(process.cwd(), false, { info() {}, error: console.error });

const REPORTS = path.join(process.cwd(), "scripts/cloudinary-migration/reports");
const MANIFEST = path.join(REPORTS, "manifest.json");

const need = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is missing in .env`);
  return v;
};
const account = (prefix: "" | "OLD_") => ({
  cloud_name: need(`${prefix}CLOUDINARY_CLOUD_NAME`), api_key: need(`${prefix}CLOUDINARY_API_KEY`), api_secret: need(`${prefix}CLOUDINARY_API_SECRET`), secure: true,
});
const OLD = account("OLD_");
const NEW = account("");
if (OLD.cloud_name === NEW.cloud_name) throw new Error("Old and new Cloudinary accounts are the same");

/** A delivery URL without its /v123/ version, so the same asset always compares equal. */
const keyOf = (url: string) => url.replace(/\/upload\/v\d+\//, "/upload/");

type Asset = { public_id: string; secure_url: string; bytes: number };
type Entry = { publicId: string; folder: string; oldUrl: string; newUrl: string; sha256: string };

async function list(config: typeof OLD): Promise<Asset[]> {
  const out: Asset[] = [];
  let cursor: string | undefined;
  do {
    const r = await cloudinary.api.resources({ ...config, resource_type: "image", type: "upload", prefix: "ikonix/", max_results: 500, next_cursor: cursor });
    out.push(...r.resources);
    cursor = r.next_cursor;
  } while (cursor);
  return out;
}

async function hash(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex");
}

async function copy() {
  const source = await list(OLD);
  const present = new Map((await list(NEW)).map((a) => [a.public_id, a]));
  console.log(`old ${OLD.cloud_name}: ${source.length} images | new ${NEW.cloud_name}: ${present.size} already there`);

  const entries: Entry[] = [];
  const failed: string[] = [];
  const queue = [...source];
  let done = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let a = queue.shift(); a; a = queue.shift()) {
      try {
        // The folder shown in the new media library: ikonix/products/<slug>, ikonix/avatars, ...
        const folder = path.posix.dirname(a.public_id);
        const copied = present.get(a.public_id)
          ?? await cloudinary.uploader.upload(a.secure_url, { ...NEW, public_id: a.public_id, asset_folder: folder, resource_type: "image", overwrite: false, unique_filename: false });
        const [before, after] = await Promise.all([hash(a.secure_url), hash(copied.secure_url)]);
        if (before !== after) throw new Error("copied file differs from the original");
        entries.push({ publicId: a.public_id, folder, oldUrl: a.secure_url, newUrl: copied.secure_url, sha256: after });
      } catch (e) {
        failed.push(`${a.public_id}: ${(e as { error?: { message?: string } }).error?.message ?? (e as Error).message}`);
      }
      if (++done % 50 === 0) console.log(`  ${done}/${source.length}`);
    }
  }));

  mkdirSync(REPORTS, { recursive: true });
  entries.sort((x, y) => x.publicId.localeCompare(y.publicId));
  writeFileSync(MANIFEST, JSON.stringify({ from: OLD.cloud_name, to: NEW.cloud_name, createdAt: new Date().toISOString(), entries }, null, 1));
  const groups: Record<string, number> = {};
  for (const e of entries) {
    const group = e.publicId.split("/").slice(0, 2).join("/");
    groups[group] = (groups[group] ?? 0) + 1;
  }
  console.log("copied and byte-identical:", entries.length, groups);
  console.log("failed:", failed.length);
  failed.forEach((f) => console.log("  " + f));
  if (failed.length) process.exitCode = 1;
}

type Change = { collection: string; id: string; path: string; before: string; after: string };

async function database() {
  await mongoose.connect(need("MONGODB_URI"), { autoCreate: false, autoIndex: false });
  const d = mongoose.connection.db!;
  console.log(`database: ${mongoose.connection.host}/${d.databaseName}`);
  return d;
}

/** Updates one record at a time, only if every field still holds the value we read. */
async function write(changes: Change[], from: "before" | "after", to: "before" | "after") {
  const d = mongoose.connection.db!;
  const records = new Map<string, Change[]>();
  for (const c of changes) records.set(`${c.collection} ${c.id}`, [...(records.get(`${c.collection} ${c.id}`) ?? []), c]);
  let updated = 0;
  const skipped: string[] = [];
  for (const [key, group] of records) {
    const id = mongoose.mongo.BSON.EJSON.parse(group[0].id, { relaxed: false });
    const r = await d.collection(group[0].collection).updateOne(
      { _id: id, ...Object.fromEntries(group.map((c) => [c.path, c[from]])) },
      { $set: Object.fromEntries(group.map((c) => [c.path, c[to]])) },
    );
    if (r.matchedCount) updated++;
    else skipped.push(key);
  }
  console.log(`records updated: ${updated}, skipped because they changed meanwhile: ${skipped.length}`);
  skipped.forEach((s) => console.log("  " + s));
  if (skipped.length) process.exitCode = 1;
}

async function links(apply: boolean) {
  const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as { from: string; to: string; entries: Entry[] };
  if (manifest.from !== OLD.cloud_name || manifest.to !== NEW.cloud_name) throw new Error("Manifest is for different accounts; run the copy step again");
  const moved = new Map(manifest.entries.map((e) => [keyOf(e.oldUrl), e.newUrl]));
  const pattern = new RegExp(`https?://res\\.cloudinary\\.com/${OLD.cloud_name}/[^\\s"'<>)\\\\]+`, "g");
  const d = await database();
  const { EJSON } = mongoose.mongo.BSON;

  const changes: Change[] = [];
  const unknown = new Set<string>();
  const walk = (value: unknown, at: string, found: (at: string, before: string, after: string) => void) => {
    if (typeof value === "string") {
      const after = value.replace(pattern, (url) => moved.get(keyOf(url)) ?? (unknown.add(url), url));
      if (after !== value) found(at, value, after);
    } else if (Array.isArray(value)) {
      value.forEach((x, i) => walk(x, `${at}.${i}`, found));
    } else if (value && Object.getPrototypeOf(value) === Object.prototype) {
      for (const [k, x] of Object.entries(value)) walk(x, at ? `${at}.${k}` : k, found);
    }
  };
  for (const { name } of await d.listCollections({ type: "collection" }, { nameOnly: true }).toArray()) {
    for await (const doc of d.collection(name).find()) {
      walk(doc, "", (at, before, after) => changes.push({ collection: name, id: EJSON.stringify(doc._id, { relaxed: false }), path: at, before, after }));
    }
  }

  const summary: Record<string, number> = {};
  for (const c of changes) {
    const field = `${c.collection}.${c.path.replace(/\.\d+(?=\.|$)/g, "[]")}`;
    summary[field] = (summary[field] ?? 0) + 1;
  }
  console.log("links to change:", changes.length, summary);
  console.log("old links with no verified copy (left unchanged):", unknown.size);
  unknown.forEach((u) => console.log("  " + u));
  if (!apply) return console.log("PREVIEW only. Nothing was written. Add --apply to change the links.");
  if (!changes.length) return;

  mkdirSync(REPORTS, { recursive: true });
  const journal = path.join(REPORTS, `journal-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(journal, JSON.stringify(changes, null, 1)); // written before the first update
  console.log(`journal (for rollback): ${journal}`);
  await write(changes, "before", "after");
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "copy") await copy();
  else if (command === "links") await links(rest.includes("--apply"));
  else if (command === "rollback" && rest[0]) {
    await database();
    await write(JSON.parse(readFileSync(rest[0], "utf8")) as Change[], "after", "before");
  } else throw new Error("Usage: migrate.ts copy | links [--apply] | rollback <journal.json>");
}

main()
  .catch((e) => { console.error((e as Error).message ?? e); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
