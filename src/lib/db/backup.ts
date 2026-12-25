import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "./firestore.ts";

// Left out: one-time reset links and counters, what the site can rebuild by itself, and people's private memory books.
const SKIP = new Set(["passwordResets", "rateLimits", "eventVectors", "errors", "cliLogins", "cliTokens", "memoryPages", "memoryPhotos"]);
const SECRET_FIELDS = ["passwordHash"];

/** Turns Firestore's own types into plain JSON, and back. */
export function encode(v: unknown): unknown {
  if (v instanceof Timestamp) return { __time: v.toDate().toISOString() };
  if (Buffer.isBuffer(v)) return { __bytes: v.toString("base64") };
  if (Array.isArray(v)) return v.map(encode);
  if (v && typeof v === "object") {
    if ("toArray" in v) return { __vector: (v as { toArray(): number[] }).toArray() };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)]));
  }
  return v;
}

export function decode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decode);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.__time === "string") return Timestamp.fromDate(new Date(o.__time));
    if (typeof o.__bytes === "string") return Buffer.from(o.__bytes, "base64");
    if (Array.isArray(o.__vector)) return FieldValue.vector(o.__vector as number[]);
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, decode(x)]));
  }
  return v;
}

/** One line of JSON per document. */
export async function* backupLines(without: string[] = []) {
  for (const col of await db().listCollections()) {
    if (SKIP.has(col.id) || without.includes(col.id)) continue;
    for await (const snap of col.stream() as AsyncIterable<FirebaseFirestore.QueryDocumentSnapshot>) {
      const data = snap.data();
      for (const f of SECRET_FIELDS) delete data[f];
      yield JSON.stringify({ c: col.id, id: snap.id, d: encode(data) }) + "\n";
    }
  }
}

/** Writes a backup's lines back. Merges, so what a backup leaves out (passwords) is kept. */
export async function restoreLines(lines: Iterable<string>) {
  let count = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const { c, id, d } = JSON.parse(line) as { c: string; id: string; d: Record<string, unknown> };
    await db().collection(c).doc(id).set(decode(d) as Record<string, unknown>, { merge: true });
    count++;
  }
  return count;
}
