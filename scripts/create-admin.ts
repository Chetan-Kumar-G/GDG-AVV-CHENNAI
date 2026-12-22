// Creates the first admin account (or makes an existing account an admin again, with the initial password).
//
//   npm run create-admin -- you@college.edu "Your Name"
//
// Reads the Firestore settings from .env.local. Prints a random first password once;
// you'll be asked to change it on first sign in.

import bcrypt from "bcryptjs";
import { createUser, findByEmail, updateUser } from "../src/lib/db/users.ts";
import { isDbConfigured } from "../src/lib/db/firestore.ts";
import { generateTempPassword } from "../src/lib/auth/password.ts";

const [emailArg, ...nameParts] = process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();
const name = nameParts.join(" ").trim() || "Club Admin";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run create-admin -- you@college.edu "Your Name"');
  process.exit(1);
}
if (!isDbConfigured()) {
  console.error("Firestore is not set up. Fill in .env.local first (see .env.example).");
  process.exit(1);
}

const password = generateTempPassword();

const passwordHash = await bcrypt.hash(password, 12);
const existing = await findByEmail(email);
if (existing) {
  await updateUser(
    existing.id,
    { role: "admin", status: "active", passwordHash, mustChangePassword: true, hasPassword: true },
    { bumpSession: true }
  );
  console.log(`\nUpdated ${email}: now an active admin with a new first password.`);
} else {
  await createUser({ name, email, passwordHash, role: "admin", designation: "Organizer", order: 1 });
  console.log(`\nCreated admin ${name} <${email}>.`);
}
console.log(`First password: ${password}  (shown only once)`);
console.log("Sign in at /login. You'll be asked to set your own password.\n");
