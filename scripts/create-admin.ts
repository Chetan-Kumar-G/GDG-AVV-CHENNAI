// Creates the first admin account (or makes an existing account an admin again, with the initial password).
//
//   npm run create-admin -- you@college.edu "Your Name"
//
// Reads MONGODB_URI (and optional MONGODB_DB) from .env.local. The first password is the part of the
// email before the @; you'll be asked to change it on first sign in.

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { User } from "../src/lib/db/user.model.ts";

const [emailArg, ...nameParts] = process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();
const name = nameParts.join(" ").trim() || "Club Admin";

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run create-admin -- you@college.edu "Your Name"');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is not set. Add it to web/.env.local first.");
  process.exit(1);
}

// Same rule as members added from /admin: the part of the email before the @.
const password = email.split("@")[0];

await mongoose.connect(process.env.MONGODB_URI, {
  dbName: process.env.MONGODB_DB || undefined,
  serverSelectionTimeoutMS: 10_000,
});
await User.syncIndexes();

const passwordHash = await bcrypt.hash(password, 12);
const existing = await User.findOne({ email });
if (existing) {
  await User.updateOne(
    { _id: existing._id },
    {
      $set: { role: "admin", status: "active", passwordHash, mustChangePassword: true, failedLoginCount: 0, lockUntil: null },
      $inc: { sessionVersion: 1 },
    }
  );
  console.log(`\nUpdated ${email}: now an active admin with the initial password again.`);
} else {
  await User.create({ name, email, passwordHash, role: "admin", designation: "Organizer", order: 1, mustChangePassword: true });
  console.log(`\nCreated admin ${name} <${email}>.`);
}
console.log(`First password: ${password}  (the part of the email before the @)`);
console.log("Sign in at /login. You'll be asked to set your own password.\n");

await mongoose.disconnect();
