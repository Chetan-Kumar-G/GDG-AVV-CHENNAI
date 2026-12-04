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

export const PASSWORD_RULES = "At least 8 characters, with a letter and a number.";
export function isStrongPassword(p: string) {
  return p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);
}
