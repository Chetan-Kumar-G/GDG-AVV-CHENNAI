import { jwtVerify, type JWTVerifyGetKey } from "jose";

// Checks a Firebase ID token the way Google documents it for third-party JWT libraries:
// https://firebase.google.com/docs/auth/admin/verify-id-tokens
export type GoogleIdentity = { uid: string; email: string; name: string; picture: string };

const MAX_SIGN_IN_AGE = 5 * 60; // only accept a token from a sign-in that just happened

export async function verifyGoogleIdToken(token: string, projectId: string, getKey: JWTVerifyGetKey): Promise<GoogleIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, getKey, {
      algorithms: ["RS256"],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      requiredClaims: ["exp", "iat", "sub", "auth_time"],
    });
    const now = Math.floor(Date.now() / 1000);
    const p = payload as typeof payload & {
      auth_time: number;
      email?: unknown;
      email_verified?: unknown;
      name?: unknown;
      picture?: unknown;
      firebase?: { sign_in_provider?: string };
    };
    if (!p.sub || p.auth_time > now + 60 || now - p.auth_time > MAX_SIGN_IN_AGE) return null;
    // Only Google sign-in: other providers could be switched on later and not prove the email.
    if (p.firebase?.sign_in_provider !== "google.com" || p.email_verified !== true || typeof p.email !== "string") return null;
    const email = p.email.trim().toLowerCase();
    return {
      uid: p.sub,
      email,
      name: (typeof p.name === "string" && p.name.trim() ? p.name.trim() : email.split("@")[0]).slice(0, 80),
      picture: typeof p.picture === "string" && p.picture.startsWith("https://") ? p.picture.slice(0, 500) : "",
    };
  } catch {
    return null;
  }
}
