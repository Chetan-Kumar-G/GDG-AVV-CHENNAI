import mongoose from "mongoose";

// One shared connection per server process.
// The cache lives on globalThis so hot reload in dev does not open a new pool on every edit,
// and a failed attempt is cleared so the next request retries instead of failing forever.

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const g = globalThis as typeof globalThis & { __mongoose?: Cache };
const cache: Cache = (g.__mongoose ??= { conn: null, promise: null });

let listenersAttached = false;

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("MONGODB_URI is not set. Add it to web/.env.local (see .env.example).");
    this.name = "DatabaseNotConfiguredError";
  }
}

export function isDbConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new DatabaseNotConfiguredError();

  // readyState 1 = connected
  if (cache.conn && mongoose.connection.readyState === 1) return cache.conn;

  if (!cache.promise) {
    if (!listenersAttached) {
      listenersAttached = true;
      mongoose.connection.on("disconnected", () => console.warn("[db] MongoDB disconnected"));
      mongoose.connection.on("reconnected", () => console.info("[db] MongoDB reconnected"));
      mongoose.connection.on("error", (err) => console.error("[db] MongoDB error:", err.message));
    }

    mongoose.set("strictQuery", true);

    cache.promise = mongoose
      .connect(uri, {
        dbName: process.env.MONGODB_DB || undefined,
        // Fail fast instead of letting queries hang when the cluster is unreachable.
        bufferCommands: false,
        serverSelectionTimeoutMS: 10_000,
        socketTimeoutMS: 45_000,
        maxPoolSize: 10,
        minPoolSize: 0,
        retryWrites: true,
      })
      .then((m) => {
        console.info("[db] MongoDB connected");
        return m;
      })
      .catch((err) => {
        cache.promise = null; // allow a retry on the next request
        throw err;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}
