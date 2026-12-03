import "server-only";
import { Readable } from "node:stream";
import { strToU8, Zip, ZipDeflate } from "fflate";
import { db } from "@/server/db";

const readme = (database: string, createdAt: string) => `Ikonix database backup
Database: ${database}
Created:  ${createdAt}

CONTENTS
  collections/<name>.json  every record of one collection (MongoDB Extended JSON array)
  indexes/<name>.json      that collection's index definitions

PRIVATE: these files hold customer details, orders, payment records and password hashes.
Image files are not included, only their links.

OPEN ONE COLLECTION IN MONGODB COMPASS
  Open or create the collection > Add Data > Import JSON or CSV file > pick collections/<name>.json

IMPORT EVERYTHING (Mac or Linux, needs MongoDB Database Tools)
  Run inside this extracted folder. Use a NEW, EMPTY database, never the live one.

  for f in collections/*.json; do
    grep -q "{" "$f" || continue   # skip empty collections (mongoimport rejects an empty list)
    mongoimport --uri "mongodb://localhost:27017/ikonix_restore" --collection "$(basename "$f" .json)" --jsonArray --file "$f"
  done

Importing does not create indexes or empty collections. To create them, point MONGODB_URI at the new database and run
  npm run ikonix:setup-db
in the project.
`;

/**
 * The whole database as a ZIP with one JSON file per collection, streamed so memory stays flat.
 * Values use canonical Extended JSON (what mongoimport and Compass read), so ObjectIds, dates and number types survive.
 * Read-only. Not a point-in-time snapshot: writes made during the download may or may not be included.
 */
export async function databaseBackupStream(): Promise<Readable> {
  const mongoose = await db();
  const database = mongoose.connection.db;
  if (!database) throw new Error("Database is not connected");
  const { EJSON } = mongoose.mongo.BSON;
  const json = (v: unknown) => EJSON.stringify(v, { relaxed: false });
  // Listed before streaming starts, so a connection problem is still reported as an error response.
  const names = (await database.listCollections({ type: "collection" }, { nameOnly: true }).toArray())
    .map((c) => c.name).filter((n) => !n.startsWith("system.")).sort();

  async function* zipped() {
    let out: Uint8Array[] = [];
    const zip = new Zip((error, chunk) => {
      if (error) throw error;
      out.push(chunk);
    });
    const open = (path: string) => {
      const file = new ZipDeflate(path, { level: 6 });
      zip.add(file);
      return file;
    };
    const drain = () => {
      const ready = out;
      out = [];
      return ready;
    };

    open("README.txt").push(strToU8(readme(database!.databaseName, new Date().toISOString())), true);
    for (const name of names) {
      const col = database!.collection(name);
      open(`indexes/${name}.json`).push(strToU8(json(await col.indexes())), true);
      const file = open(`collections/${name}.json`);
      file.push(strToU8("["));
      let first = true;
      // Keep BSON types as stored instead of converting them to plain JS numbers.
      for await (const doc of col.find({}, { promoteValues: false, promoteLongs: false, bsonRegExp: true })) {
        file.push(strToU8(`${first ? "" : ","}\n${json(doc)}`));
        first = false;
        yield* drain();
      }
      file.push(strToU8("\n]\n"), true);
      yield* drain();
    }
    zip.end();
    yield* drain();
  }

  // A read error destroys the stream, so a broken backup fails the download instead of looking complete.
  return Readable.from(zipped(), { objectMode: false });
}
