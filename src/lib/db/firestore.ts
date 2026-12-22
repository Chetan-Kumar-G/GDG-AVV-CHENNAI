// The one Firestore connection, using Google's Admin SDK. Server only: browsers never talk to the
// database. No Next-only imports, because scripts/create-admin.ts uses this with plain Node.
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp, type DocumentSnapshot, type Firestore } from "firebase-admin/firestore";

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("Firestore is not set up. See .env.example.");
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDbConfigured() {
  const e = process.env;
  return Boolean(e.FIREBASE_SERVICE_ACCOUNT || e.GOOGLE_APPLICATION_CREDENTIALS || e.FIRESTORE_EMULATOR_HOST);
}

const g = globalThis as typeof globalThis & { __firestore?: Firestore };

export function db(): Firestore {
  if (g.__firestore) return g.__firestore;
  if (!isDbConfigured()) throw new DatabaseNotConfiguredError();

  const key = process.env.FIREBASE_SERVICE_ACCOUNT; // the key file's JSON, for hosts without files
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const app =
    getApps()[0] ??
    initializeApp(
      process.env.FIRESTORE_EMULATOR_HOST
        ? { projectId: projectId || "demo-local" }
        : key
          ? { credential: cert(JSON.parse(key)) }
          : { credential: applicationDefault(), projectId }
    );
  const firestore = getFirestore(app);
  firestore.settings({ ignoreUndefinedProperties: true });
  return (g.__firestore = firestore);
}

/** A document as a plain object with its id, and timestamps turned back into Dates. */
export function fromDoc<T>(snap: DocumentSnapshot): T | null {
  const data = snap.data();
  if (!data) return null;
  for (const [k, v] of Object.entries(data)) if (v instanceof Timestamp) data[k] = v.toDate();
  return { ...data, id: snap.id } as T;
}

export const fromDocs = <T>(snaps: DocumentSnapshot[]) => snaps.flatMap((s) => fromDoc<T>(s) ?? []);
