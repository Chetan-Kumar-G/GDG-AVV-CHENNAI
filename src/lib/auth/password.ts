import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

const ROUNDS = 12;

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

// First and reset passwords are random, so knowing someone's email gives nothing away.
// No look-alike characters (0/O, 1/l/I), since admins read these out or retype them.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";

export function generateTempPassword(length = 14) {
  const all = LETTERS + DIGITS;
  for (;;) {
    const p = Array.from({ length }, () => all[randomInt(all.length)]).join("");
    if (isStrongPassword(p)) return p;
  }
}

// Compare against a dummy hash so a login for an unknown email takes as long as a real one.
let dummyHash: Promise<string> | null = null;
export async function burnPasswordCheck(plain: string) {
  dummyHash ??= bcrypt.hash("not-a-real-password", ROUNDS);
  await bcrypt.compare(plain, await dummyHash);
}

export const PASSWORD_RULES = "8 to 72 characters, with a letter and a number.";
// bcrypt only reads the first 72 bytes, so longer passwords are refused rather than silently cut.
export function isStrongPassword(p: string) {
  return p.length >= 8 && new TextEncoder().encode(p).length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);
}
