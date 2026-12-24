// Puts a downloaded backup back:  node --env-file=.env.local scripts/restore.ts backup.ndjson --live
import { readFileSync } from "node:fs";
import { restoreLines } from "../src/lib/db/backup.ts";

const [file, flag] = process.argv.slice(2);
if (!file || (!process.env.FIRESTORE_EMULATOR_HOST && flag !== "--live")) {
  console.error("Usage: restore.ts <backup.ndjson> --live  (--live writes to the real database and overwrites what is there)");
  process.exit(1);
}
console.log(`Restored ${await restoreLines(readFileSync(file, "utf8").split("\n"))} records.`);
