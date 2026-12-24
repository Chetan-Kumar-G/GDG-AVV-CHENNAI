import "server-only";
import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "@/lib/db/firestore";
import { eventVector, getEvent, listEvents } from "@/lib/db/events";
import { listPublicEvents } from "@/lib/events-data";
import type { ClubEvent } from "@/lib/events";
import { formatDateTime } from "@/lib/time";
import { cosine } from "./agents";
import { asDocument, asQuery, embed, isAiConfigured } from "./gemini";

// The vector database is Firestore's own vector search. Only public events are ever stored here
// (a draft's vector is deleted), so searching needs no filter. Index: see the README.

/** (Re)embeds one public event if its text changed. Drafts are never sent anywhere. */
export async function indexEvent(id: string) {
  if (!isAiConfigured()) return;
  const e = await getEvent(id);
  if (!e || e.status === "draft") return;
  const text = [e.kind, e.venue, formatDateTime(e.startsAt.toISOString()), e.summary, e.description, e.recap].filter(Boolean).join("\n");
  const doc = asDocument(e.title, text);
  const hash = createHash("sha256").update(doc).digest("hex");
  const ref = eventVector(id);
  if ((await ref.get()).data()?.hash === hash) return;
  await ref.set({ embedding: FieldValue.vector(await embed(doc)), hash });
}

/** Embeds every public event. */
export async function rebuildIndex() {
  const events = await listEvents(["published", "cancelled"]);
  for (const e of events) await indexEvent(e.id);
  return { count: events.length };
}

/** Public events closest in meaning to the question. */
export async function searchEvents(query: string, limit = 5): Promise<ClubEvent[]> {
  const { upcoming, past } = await listPublicEvents();
  const byId = new Map([...upcoming, ...past].map((e) => [e.id, e]));
  const vector = await embed(asQuery(query));
  const vectors = db().collection("eventVectors");

  let ids: string[];
  try {
    const found = await vectors.findNearest({ vectorField: "embedding", queryVector: vector, limit, distanceMeasure: "COSINE" }).get();
    ids = found.docs.map((d) => d.id);
  } catch (err) {
    // No vector index yet: compare in memory, which is fine for a few hundred events.
    console.warn("[search] vector index unavailable:", (err as Error).message);
    ids = (await vectors.get()).docs
      .map((d) => ({ id: d.id, score: cosine(vector, (d.data().embedding as { toArray(): number[] }).toArray()) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((d) => d.id);
  }
  return ids.flatMap((id) => byId.get(id) ?? []);
}
