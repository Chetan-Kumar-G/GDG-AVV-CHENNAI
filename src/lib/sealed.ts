// Locks text behind a password (AES-256-GCM), as base64 that can travel as a .txt attachment.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

export const SEALED = "CLUBBACKUP1\n";

export function seal(text: string, password: string) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", scryptSync(password, salt, 32), iv);
  const data = Buffer.concat([cipher.update(gzipSync(text)), cipher.final()]);
  return SEALED + Buffer.concat([salt, iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Throws on the wrong password or a changed file. */
export function unseal(sealed: string, password: string) {
  const all = Buffer.from(sealed.slice(sealed.indexOf("\n") + 1), "base64");
  const decipher = createDecipheriv("aes-256-gcm", scryptSync(password, all.subarray(0, 16), 32), all.subarray(16, 28));
  decipher.setAuthTag(all.subarray(28, 44));
  return gunzipSync(Buffer.concat([decipher.update(all.subarray(44)), decipher.final()])).toString("utf8");
}
