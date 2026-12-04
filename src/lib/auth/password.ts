import bcrypt from "bcryptjs";

const ROUNDS = 12;

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, ROUNDS);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

// Club rule: a member's first password is the part of their email before the @
// (ch.sc.u4cse24109@ch.students.amrita.edu -> ch.sc.u4cse24109).
// It only works until they sign in once: they must set their own password straight away.
export function initialPasswordFor(email: string) {
  return email.trim().toLowerCase().split("@")[0];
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
