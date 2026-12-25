import { db, fromDoc, fromDocs } from "./firestore.ts";
import { removeUserProjects } from "./projects.ts";
import { removeUserRsvps } from "./rsvps.ts";
import { removeUserCommunity } from "./community.ts";
import { removeUserActivities } from "./activities.ts";
import { removeUserOps } from "./ops.ts";
import { removeUserTelegram } from "./telegram-link.ts";
import { removeUserMemories } from "./memories.ts";

// "guest" = signed up with Google. Not part of the club until an admin makes them a member.
export type Role = "member" | "admin" | "guest";

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null; // none for Google-only accounts. Never send it to the browser.
  hasPassword: boolean;
  firebaseUid: string | null; // set once they sign in with Google
  role: Role;
  status: "active" | "removed";
  designation: string;
  team: string;
  order: number;
  showOnTeamPage: boolean;
  bio: string;
  phone: string;
  branch: string;
  rollNumber?: string;
  year: string;
  skills: string[];
  avatarUrl: string;
  social: { github: string; linkedin: string; website: string };
  mustChangePassword: boolean;
  passwordChangedAt: Date | null;
  sessionVersion: number; // bump to sign the user out everywhere
  lastLoginAt: Date | null;
  createdAt: Date;
  showOnLeaderboard?: boolean; // off unless they turn it on
};

export class EmailTakenError extends Error {
  name = "EmailTakenError";
}
export class LastAdminError extends Error {
  name = "LastAdminError";
}

const users = () => db().collection("users");
// Firestore has no unique indexes, so these documents claim an email or Google id for one user.
const emailLock = (email: string) => db().collection("userEmails").doc(encodeURIComponent(email));
const googleLock = (uid: string) => db().collection("googleUids").doc(uid);

export async function getUser(id: string) {
  return fromDoc<UserRecord>(await users().doc(id).get());
}

export async function getUsersByIds(ids: string[]) {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return new Map<string, UserRecord>();
  const snaps = await db().getAll(...unique.map((id) => users().doc(id)));
  return new Map(fromDocs<UserRecord>(snaps).map((u) => [u.id, u]));
}

async function fromLock(ref: ReturnType<typeof emailLock>) {
  const userId = (await ref.get()).data()?.userId as string | undefined;
  return userId ? getUser(userId) : null;
}
export const findByEmail = (email: string) => fromLock(emailLock(email));
export const findByFirebaseUid = (uid: string) => fromLock(googleLock(uid));

export async function listByRole(...roles: Role[]) {
  return fromDocs<UserRecord>((await users().where("role", "in", roles).get()).docs);
}

/** The public team page: active members who are shown, in the order the admins chose. */
export async function listTeam() {
  return (await listByRole("member", "admin"))
    .filter((u) => u.status === "active" && u.showOnTeamPage)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export type NewUser = Partial<Omit<UserRecord, "id" | "createdAt">> & { name: string; email: string };

export async function createUser(data: NewUser) {
  const ref = users().doc();
  const user: Omit<UserRecord, "id"> = {
    passwordHash: null, hasPassword: true, firebaseUid: null, role: "member", status: "active",
    designation: "Member", team: "", order: 100, showOnTeamPage: true, bio: "", phone: "", branch: "",
    year: "", skills: [], avatarUrl: "", social: { github: "", linkedin: "", website: "" },
    mustChangePassword: true, passwordChangedAt: null, sessionVersion: 0, lastLoginAt: null,
    createdAt: new Date(), ...data,
  };
  await db().runTransaction(async (tx) => {
    if ((await tx.get(emailLock(user.email))).exists) throw new EmailTakenError();
    if (user.firebaseUid && (await tx.get(googleLock(user.firebaseUid))).exists) throw new EmailTakenError();
    tx.create(ref, user);
    tx.create(emailLock(user.email), { userId: ref.id });
    if (user.firebaseUid) tx.create(googleLock(user.firebaseUid), { userId: ref.id });
  });
  return { ...user, id: ref.id } as UserRecord;
}

export type UpdateOptions = {
  when?: (current: UserRecord) => boolean; // skip the update unless this holds
  bumpSession?: boolean; // sign them out everywhere
  keepAdmin?: boolean; // refuse if this would leave the club with no active admin
};

/** Applies a change atomically. Returns false if there is no such user or `when` said no. */
export async function updateUser(id: string, patch: Partial<Omit<UserRecord, "id">>, opts: UpdateOptions = {}) {
  const ref = users().doc(id);
  return db().runTransaction(async (tx) => {
    const current = fromDoc<UserRecord>(await tx.get(ref));
    if (!current || (opts.when && !opts.when(current))) return false;
    const next = { ...current, ...patch };

    // All reads have to happen before the first write.
    const isActiveAdmin = (u: UserRecord) => u.role === "admin" && u.status === "active";
    if (opts.keepAdmin && isActiveAdmin(current) && !isActiveAdmin(next)) {
      const admins = fromDocs<UserRecord>((await tx.get(users().where("role", "==", "admin"))).docs);
      if (!admins.some((a) => a.id !== id && a.status === "active")) throw new LastAdminError();
    }
    const emailChanged = next.email !== current.email;
    if (emailChanged && (await tx.get(emailLock(next.email))).exists) throw new EmailTakenError();
    const googleChanged = next.firebaseUid !== current.firebaseUid;
    if (googleChanged && next.firebaseUid && (await tx.get(googleLock(next.firebaseUid))).exists) throw new EmailTakenError();

    if (emailChanged) {
      tx.delete(emailLock(current.email));
      tx.create(emailLock(next.email), { userId: id });
    }
    if (googleChanged) {
      if (current.firebaseUid) tx.delete(googleLock(current.firebaseUid));
      if (next.firebaseUid) tx.create(googleLock(next.firebaseUid), { userId: id });
    }
    tx.update(ref, { ...patch, ...(opts.bumpSession ? { sessionVersion: current.sessionVersion + 1 } : {}) });
    return true;
  });
}

export async function deleteUser(id: string) {
  const user = await getUser(id);
  if (!user) return;
  await removeUserRsvps(id);
  await removeUserProjects(id);
  await removeUserCommunity(id);
  await removeUserActivities(id);
  await removeUserOps(id);
  await removeUserTelegram(id);
  await removeUserMemories(id);
  const batch = db().batch();
  batch.delete(users().doc(id));
  batch.delete(emailLock(user.email));
  if (user.firebaseUid) batch.delete(googleLock(user.firebaseUid));
  batch.delete(db().collection("avatars").doc(id));
  batch.delete(db().collection("applications").doc(id));
  await batch.commit();
}
