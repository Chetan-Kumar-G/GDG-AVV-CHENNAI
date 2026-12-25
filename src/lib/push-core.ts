// Web push without a library. Messages carry no payload: the push only wakes the browser, which
// then asks this site what to say. So there is nothing to encrypt, and only the signature is needed.
import { createECDH, createPrivateKey, hkdfSync, sign } from "node:crypto";

const b64 = (v: Buffer | string) => Buffer.from(v).toString("base64url");

/** The server's push identity, worked out from an existing secret so there is no new key to set up. */
export function vapidKeys(secret: string) {
  const d = Buffer.from(hkdfSync("sha256", secret, "gdg-web-push", "vapid-p256", 32));
  const ec = createECDH("prime256v1");
  ec.setPrivateKey(d);
  const point = ec.getPublicKey();
  const key = createPrivateKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", d: b64(d), x: b64(point.subarray(1, 33)), y: b64(point.subarray(33)) },
  });
  return { publicKey: b64(point), key };
}

export function authorizationFor(endpoint: string, keys: ReturnType<typeof vapidKeys>, subject: string, now = Date.now()) {
  const body = `${b64(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${b64(
    JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })
  )}`;
  const signature = sign("sha256", Buffer.from(body), { key: keys.key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${body}.${b64(signature)}, k=${keys.publicKey}`;
}

// The browsers' push services. A subscription's address comes from the visitor, so the server
// only ever calls these, never whatever it is handed.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];

export function allowedEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string" || endpoint.length > 700) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && PUSH_HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}
