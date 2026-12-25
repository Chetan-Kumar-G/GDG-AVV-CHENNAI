// Everything the club holds about one person, for them to download.
import { db } from "./firestore.ts";
import { getReader } from "./newsletter.ts";

// Secrets, and fields that only mean something to the server.
const HIDE = new Set(["passwordHash", "sessionVersion", "firebaseUid", "code", "token"]);

function plain(v: unknown): unknown {
  if (v && typeof v === "object") {
    if ("toDate" in v) return (v as { toDate(): Date }).toDate().toISOString();
    if (Array.isArray(v)) return v.map(plain);
    return Object.fromEntries(Object.entries(v).filter(([k]) => !HIDE.has(k)).map(([k, x]) => [k, plain(x)]));
  }
  return v;
}

const BY_FIELD = {
  signUps: ["rsvps", "userId"],
  giftsWon: ["gifts", "userId"],
  payments: ["payments", "userId"],
  storeOrders: ["swagOrders", "userId"],
  projects: ["projects", "ownerId"],
  talkProposals: ["proposals", "userId"],
  pollVotes: ["pollVotes", "userId"],
  questions: ["questions", "userId"],
  studyProgress: ["trackProgress", "userId"],
  certificates: ["roleCerts", "userId"],
  signupAlerts: ["signupWatchers", "userId"],
  tasks: ["tasks", "assignee"],
  borrowedEquipment: ["equipment", "loan.userId"],
  captureTheFlagTeams: ["ctfMembers", "userId"],
  captureTheFlagGuesses: ["ctfLog", "userId"],
  hackathonSubmissions: ["submissions", "userId"],
  scoresYouGave: ["scores", "userId"],
  helpRequests: ["eventHelp", "userId"],
  announcementsYouPosted: ["eventNews", "userId"],
} as const;

export async function collectMyData(userId: string) {
  const col = (name: string) => db().collection(name);
  const one = async (name: string) => plain((await col(name).doc(userId).get()).data() ?? null);
  const lists = await Promise.all(
    Object.entries(BY_FIELD).map(async ([label, [name, field]]) => [label, (await col(name).where(field, "==", userId).get()).docs.map((d) => plain(d.data()))] as const)
  );
  // Only which shifts, not who else is on them.
  const shifts = (await col("shifts").where("userIds", "array-contains", userId).get()).docs.map((d) => ({ title: d.data().title, time: d.data().time }));
  const profile = (await one("users")) as { email?: string } | null;
  return {
    profile,
    newsletter: profile?.email ? plain((await getReader(profile.email)) ?? null) : null,
    teamApplication: await one("applications"),
    lookingForTeam: await one("teamPosts"),
    volunteerShifts: shifts,
    portfolioPage: await one("portfolios"),
    // The pictures themselves are large; the details are enough to find them.
    wallPhotos: (await col("eventWall").where("userId", "==", userId).select("eventId", "status", "createdAt").get()).docs.map((d) => plain(d.data())),
    lostAndFound: (await col("lostFound").where("userId", "==", userId).select("eventId", "kind", "text", "createdAt").get()).docs.map((d) => plain(d.data())),
    // Written and drawn pages. The photos are in the book itself.
    memoryBook: (await col("memoryPages").where("userId", "==", userId).get()).docs.map((d) => plain(d.data())),
    ...Object.fromEntries(lists),
  };
}

export const hasBorrowedEquipment = async (userId: string) => !(await db().collection("equipment").where("loan.userId", "==", userId).limit(1).get()).empty;
