import "server-only";
import { importX509, type JWTVerifyGetKey } from "jose";
import { verifyGoogleIdToken } from "./firebase-token";

const CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cache: { certs: Record<string, string>; expires: number } | null = null;

const getKey: JWTVerifyGetKey = async (header) => {
  if (!cache || cache.expires < Date.now()) {
    const res = await fetch(CERTS_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`Couldn't load Google's keys (${res.status})`);
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
    cache = { certs: (await res.json()) as Record<string, string>, expires: Date.now() + maxAge * 1000 };
  }
  const pem = header.kid ? cache.certs[header.kid] : undefined;
  if (!pem) throw new Error("Unknown signing key");
  return importX509(pem, "RS256");
};

export const isGoogleSignInConfigured = () => Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);

export async function verifyGoogleToken(token: string) {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return projectId ? verifyGoogleIdToken(token, projectId, getKey) : null;
}
