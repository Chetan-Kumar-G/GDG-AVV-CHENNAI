import { listNews } from "@/lib/db/live";
import { asksCommute, DAY_PLANS, isDayPlan, parseSchedule } from "@/lib/dayplan";
import "server-only";
import QRCode from "qrcode";
import { TEAMS, type Member } from "@/lib/members";
import { listProgress, listQuestions, listTeamPosts, listTracks } from "@/lib/db/activities";
import { getApplication } from "@/lib/db/applications";
import { listAnnouncements, listPolls, listShifts, pollResults } from "@/lib/db/community";
import { listResources, listSponsors } from "@/lib/db/content";
import { getContest, listContests, teamOf } from "@/lib/db/ctf";
import { getEvent } from "@/lib/db/events";
import { listUserRoleCerts } from "@/lib/db/ops";
import { listUserPayments } from "@/lib/db/payments";
import { listProjects } from "@/lib/db/projects";
import { getRsvp, listAllRsvps, listUserRsvps, waitlistPlace } from "@/lib/db/rsvps";
import { listOrders, listProducts, listUserOrders } from "@/lib/db/swag";
import { getUser, getUsersByIds, listTeam } from "@/lib/db/users";
import { isWatching } from "@/lib/db/watchers";
import { phaseOf, scoreboard } from "@/lib/ctf";
import { board } from "@/lib/ctf-board";
import { resultsOut } from "@/lib/countdown";
import { isEmailConfigured } from "@/lib/email";
import { getMyOpenTasks, getPublicEvent, listPublicEvents } from "@/lib/events-data";
import { eventEnd, questionsOpen, TASK_STATUSES, type ClubEvent } from "@/lib/events";
import { featureOn } from "@/lib/features-cache";
import type { FeatureKey } from "@/lib/features";
import { badges, points, type Activity } from "@/lib/points";
import { priceFor } from "@/lib/pricing";
import { remaining } from "@/lib/swag";
import { formatDateTime } from "@/lib/time";
import { seatLabel, seatPlan } from "@/lib/venues";

// The terminal's pages. They are described here and only drawn by the app, so a new page or
// button doesn't need anyone to update what they installed. Each shows what the website shows
// that person, no more.

export type Tone = "title" | "dim" | "good" | "warn" | "bad";
export type Line = string | { text: string; tone: Tone } | { qr: string };
export type Field = { name: string; label: string; yes?: boolean; optional?: boolean; value?: string };
export type Option =
  | { label: string; go: string[] }
  | { label: string; do: string; args?: (string | number | boolean)[]; fields?: Field[]; set?: Record<string, string>; confirm?: string }
  | { label: string; url: string };
export type Screen = { title: string; lines: Line[]; options: Option[] };

type Ctx = { user: Member; site: string; arg: string };

const title = (text: string): Line => ({ text, tone: "title" });
const dim = (text: string): Line => ({ text, tone: "dim" });
const good = (text: string): Line => ({ text, tone: "good" });
const warn = (text: string): Line => ({ text, tone: "warn" });
const screen = (heading: string, lines: Line[] = [], options: Option[] = []): Screen => ({ title: heading, lines, options });
const gone = () => screen("Not found", ["That isn't there, or you can't see it."]);
const member = (u: Member) => u.role !== "guest";

/* ---------- home ---------- */

const PAGES: [string, string, FeatureKey?, ((u: Member) => boolean)?][] = [
  ["events", "Events"],
  ["tickets", "My tickets and certificates"],
  ["news", "News", "announcements"],
  ["ctf", "Capture the flag", "ctf"],
  ["polls", "Polls", "polls", member],
  ["learn", "Study tracks", "learn"],
  ["ask", "Ask AI", "ask"],
  ["findteam", "Find a team", "teams"],
  ["projects", "Projects", "projects"],
  ["resources", "Resources", "resources"],
  ["leaderboard", "Leaderboard", "leaderboard"],
  ["store", "Store", "store"],
  ["people", "Our team"],
  ["gallery", "Gallery", "gallery"],
  ["sponsors", "Sponsors", "sponsors"],
  ["tasks", "My tasks", undefined, member],
  ["apply", "Join a team", "apply", (u) => !member(u)],
  ["propose", "Propose a talk", "propose"],
  ["profile", "My profile"],
  ["more", "Calendar, contact and newsletter"],
];

async function home({ user }: Ctx) {
  const options: Option[] = [];
  for (const [page, label, key, may] of PAGES) {
    if ((!may || may(user)) && (!key || (await featureOn(key)))) options.push({ label, go: [page] });
  }
  return screen("Menu", [], options);
}

/* ---------- events ---------- */

async function events({ user }: Ctx) {
  const [{ upcoming, past }, mine] = await Promise.all([listPublicEvents(), listUserRsvps(user.id)]);
  const status = new Map(mine.map((r) => [r.eventId, r.status]));
  const entry = (e: ClubEvent): Option => ({
    label: `${e.title} · ${formatDateTime(e.startsAt)}${status.get(e.id) === "going" ? " · you're going" : status.get(e.id) === "waitlist" ? " · waitlisted" : ""}${e.status === "cancelled" ? " · cancelled" : ""}`,
    go: ["event", e.slug],
  });
  return screen("Events", upcoming.length ? [] : [dim("Nothing coming up.")], [...upcoming, ...past.slice(0, 10)].map(entry));
}

function seatMap(e: ClubEvent, mine: string): Line[] {
  const plan = seatPlan(e);
  if (!plan) return [];
  const taken = new Set([...e.takenSeats, ...e.reservedSeats]);
  const rows = Array.from({ length: plan.rows }, (_, row) => {
    const seats = Array.from({ length: plan.perRow }, (_, col) => {
      const label = seatLabel(row, col);
      return label === mine ? "@" : taken.has(label) ? "x" : "·";
    });
    return `${seatLabel(row, 0)[0]}  ${seats.join(" ")}`;
  });
  return ["", dim(`${plan.front} is this way ↑   · free   x taken   @ yours   (seats are like ${seatLabel(0, 0)}, ${seatLabel(0, 1)})`), ...rows];
}

async function event({ user, site, arg }: Ctx) {
  const e = await getPublicEvent(arg);
  if (!e) return gone();
  const past = eventEnd(e) < new Date();
  const open = e.status === "published" && !past;
  const mine = await getRsvp(e.id, user.id);
  const page = `${site}/events/${e.slug}`;
  const lines: Line[] = [
    dim(`${e.kind} · ${formatDateTime(e.startsAt)}${e.endsAt ? ` to ${formatDateTime(e.endsAt)}` : ""} · ${e.venue || "Venue to be announced"}`),
    ...(e.status === "cancelled" ? [{ text: "Cancelled", tone: "bad" as const }] : []),
    ...(e.summary ? ["", e.summary] : []),
    ...(e.description ? ["", e.description] : []),
    ...(e.rules ? ["", title("Event rules"), e.rules] : []),
    ...(e.results ? ["", title("Results"), e.results] : []),
    ...(e.resultsAt && !resultsOut(e.resultsAt) ? [warn(`Results on ${formatDateTime(e.resultsAt)}`)] : []),
    ...(e.recap ? ["", title("How it went"), e.recap] : []),
    ...[e.slidesUrl && `Slides: ${e.slidesUrl}`, e.recordingUrl && `Recording: ${e.recordingUrl}`, ...e.videoUrls.map((v) => `Video: ${v}`)].filter(Boolean),
    "",
    `${e.going} going${e.capacity ? ` of ${e.capacity} seats` : ""}${e.price ? ` · ₹${priceFor(e, user.role)}` : " · free"}`,
  ];
  if (isDayPlan(e.dayPlan)) lines.push(warn(DAY_PLANS[e.dayPlan]));
  for (const i of parseSchedule(e.schedule)) lines.push(`${i.when}  ${i.what}${i.anywhere ? " (join from anywhere)" : " (on campus)"}`);
  for (const n of (await listNews(e.id)).slice(0, 5)) lines.push(warn(`Announcement: ${n.text}`));
  if (e.snacksOn && !past) lines.push(dim(`Snacks are on sale on the website: ${e.snackMenu}`));
  const options: Option[] = [];
  if (mine) {
    if (mine.status === "going") lines.push(good("You're going. Your ticket is under “My tickets and certificates”."));
    if (mine.status === "waitlist" && !past) lines.push(warn(`You're number ${await waitlistPlace(e.id, user.id)} on the waitlist.`));
    if (mine.teamId) lines.push(`Team ${mine.teamName}. Teammates join with the code ${mine.teamId.split("_")[1]}.`);
    if (mine.seat) lines.push(`Your seat: ${mine.seat}`);
  }
  const notYet = e.signupOpensAt && new Date(e.signupOpensAt) > new Date();
  if (open && e.registrationUrl) options.push({ label: "Register (on another website)", url: e.registrationUrl });
  else if (open && !mine && notYet) {
    lines.push(warn(`Sign-up opens ${formatDateTime(e.signupOpensAt!)}.`));
    if (isEmailConfigured()) {
      const watching = await isWatching(e.id, user.id);
      options.push({ label: watching ? "Stop telling me when sign-up opens" : "Email me when sign-up opens", do: "signupAlert", args: [e.id, !watching] });
    }
  } else if (open && e.price && (!mine || mine.status === "held")) {
    lines.push(dim("Paying happens in your browser."));
    options.push({ label: "Pay and register on the website", url: page });
  } else if (open && !mine) {
    const questions: Field[] = e.questions.map((q, i) => ({ name: `q${i}`, label: q }));
    const seat: Field[] = seatPlan(e) && !(e.capacity && e.going + e.held >= e.capacity) ? [{ name: "seat", label: "Seat (see the map)" }] : [];
    const travel: Field[] = asksCommute(e.dayPlan)
      ? [
          { name: "commute", label: "Day scholar or hosteller? (type day or hostel)" },
          { name: "busRoute", label: "Bus route", optional: true },
          { name: "leaveAt", label: "Time you must leave, like 16:30", optional: true },
          { name: "share", label: "Show your name to others on your bus route?", yes: true, optional: true },
          ...(e.dayPlan === "hostel" ? [{ name: "needsRoom", label: "Do you need a hostel room?", yes: true, optional: true }] : []),
        ]
      : [];
    const last: Field[] = [
      { name: "noPhotos", label: "Ask us not to post photos of you?", yes: true, optional: true },
      { name: "agree", label: `Agree to the event rules and terms (${site}/terms)?`, yes: true },
    ];
    const join = (label: string, extra: Field[], set?: Record<string, string>): Option => ({ label, do: "joinEvent", args: [e.id], fields: [...extra, ...questions, ...travel, ...seat, ...last], set });
    if (e.teamSize > 1) {
      options.push(join("Sign up with a new team", [{ name: "teamName", label: "Team name" }], { teamMode: "create" }));
      options.push(join("Sign up with a team code", [{ name: "teamCode", label: "6-character team code" }], { teamMode: "join" }));
    } else options.push(join(e.capacity && e.going >= e.capacity ? "Join the waitlist" : "I'm going", []));
  }
  if (mine && !past && e.status === "published") {
    if (seatPlan(e) && mine.status === "going" && !mine.checkedInAt) {
      options.push({ label: mine.seat ? "Change seat" : "Choose a seat", do: "changeSeat", args: [e.id], fields: [{ name: "seat", label: "Seat (see the map)" }] });
    }
    options.push({ label: mine.noPhotos ? "Photos of me are fine" : "Don't post photos of me", do: "photoChoice", args: [e.id, !mine.noPhotos] });
    if (!mine.checkedInAt && !mine.paid) options.push({ label: "Cancel my place", do: "cancelRsvp", args: [e.id], confirm: "Give up your place?" });
  }
  if (mine?.checkedInAt) {
    options.push({ label: mine.rating ? "Change my rating" : "Rate this event", do: "feedback", args: [e.id], fields: [{ name: "rating", label: "Rating, 1 to 5" }, { name: "comment", label: "Comment", optional: true }] });
  }
  if (e.status !== "cancelled" && questionsOpen(e)) options.push({ label: "Questions from the audience", go: ["questions", e.slug] });
  if (member(user)) options.push({ label: "Volunteer at this event", go: ["shifts", e.slug] });
  options.push({ label: "Open on the website", url: page });
  return screen(e.title, [...lines, ...(open ? seatMap(e, mine?.seat ?? "") : [])], options);
}

async function questions({ user, arg }: Ctx) {
  const e = await getPublicEvent(arg);
  if (!e || !questionsOpen(e)) return screen("Questions", ["Questions are closed for this event."]);
  const list = (await listQuestions(e.id)).sort((a, b) => Number(a.answered) - Number(b.answered) || b.votes.length - a.votes.length);
  return screen(
    `Questions · ${e.title}`,
    list.length ? list.map((q, i) => `${i + 1}. ${q.text}  (${q.votes.length} votes${q.answered ? ", answered" : ""})`) : [dim("No questions yet.")],
    [
      { label: "Ask a question", do: "askQuestion", args: [e.id], fields: [{ name: "text", label: "Your question" }] },
      ...list.filter((q) => !q.answered).slice(0, 15).map((q): Option => {
        const up = !q.votes.includes(user.id);
        return { label: `${up ? "Vote for" : "Take back my vote on"}: ${q.text.slice(0, 60)}`, do: "voteQuestion", args: [q.id, e.id, up] };
      }),
    ]
  );
}

async function shifts({ user, arg }: Ctx) {
  const e = member(user) ? await getPublicEvent(arg) : null;
  if (!e) return gone();
  const list = await listShifts(e.id);
  const over = eventEnd(e) < new Date();
  return screen(
    `Volunteer · ${e.title}`,
    list.length ? list.map((s) => `${s.title}${s.time ? ` · ${s.time}` : ""} · ${s.userIds.length}/${s.slots}${s.userIds.includes(user.id) ? " · you're on" : ""}`) : [dim("No shifts yet.")],
    over ? [] : list.flatMap((s): Option[] => {
      const on = s.userIds.includes(user.id);
      return on || s.userIds.length < s.slots ? [{ label: `${on ? "Leave" : "Take"}: ${s.title}`, do: "shift", args: [s.id, !on] }] : [];
    })
  );
}

/* ---------- mine ---------- */

async function tickets({ user, site }: Ctx) {
  const [rsvps, payments, certs] = await Promise.all([listUserRsvps(user.id), listUserPayments(user.id), listUserRoleCerts(user.id)]);
  const lines: Line[] = [];
  const options: Option[] = [];
  for (const r of rsvps) {
    const e = await getEvent(r.eventId);
    if (!e || e.status === "draft") continue;
    const over = eventEnd({ startsAt: e.startsAt.toISOString(), endsAt: e.endsAt?.toISOString() ?? null }) < new Date();
    if (r.checkedInAt) options.push({ label: `Certificate: ${e.title}`, url: `${site}/certificate/${r.certificateId}` });
    else if (r.status === "going" && !over && e.status === "published") {
      // Block characters, so any terminal can show a code the door scanner reads.
      const qr = await QRCode.toString(`${site}/checkin/${r.code}`, { type: "utf8", margin: 2 });
      lines.push("", title(e.title), dim(`${formatDateTime(e.startsAt.toISOString())} · ${e.venue}${r.seat ? ` · seat ${r.seat}` : ""}`), { qr });
    }
  }
  for (const c of certs) {
    const e = await getEvent(c.eventId);
    if (e?.status === "published") options.push({ label: `${c.role} certificate: ${e.title}`, url: `${site}/certificate/${c.id}` });
  }
  for (const p of payments.filter((p) => p.status !== "created")) options.push({ label: `Receipt ₹${p.amount / 100}${p.status === "refunded" ? " (refunded)" : ""}`, url: `${site}/receipt/ticket/${p.id}` });
  return screen("My tickets and certificates", lines.length ? ["Show a code at the door.", ...lines] : [dim("No upcoming tickets.")], options);
}

async function profile({ user, site }: Ctx) {
  const [rsvps, projects, mine] = await Promise.all([listUserRsvps(user.id), listProjects(), getUser(user.id)]);
  const activity = { attended: rsvps.filter((r) => r.checkedInAt).length, projects: projects.filter((p) => p.ownerId === user.id && p.status === "approved").length };
  const facts = [["Email", user.email], ["Role", `${user.designation || user.role}${user.team ? ` · ${user.team}` : ""}`], ["Phone", user.phone], ["Branch", user.branch], ["Roll number", user.rollNumber], ["Year", user.year], ["Skills", user.skills.join(", ")], ["GitHub", user.social.github], ["LinkedIn", user.social.linkedin], ["Website", user.social.website], ["About", user.bio]];
  const fields: Field[] = (
    [["name", "Name", user.name], ["bio", "About you", user.bio], ["phone", "Phone", user.phone], ["branch", "Branch", user.branch], ["rollNumber", "Roll number", user.rollNumber], ["year", "Year", user.year], ["skills", "Skills, separated by commas", user.skills.join(", ")], ["github", "GitHub address", user.social.github], ["linkedin", "LinkedIn address", user.social.linkedin], ["website", "Website", user.social.website]] as const
  ).map(([name, label, value]) => ({ name, label, value, optional: true }));
  const board = await featureOn("leaderboard");
  return screen(
    user.name,
    [...facts.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), "", ...(board ? [good(`${points(activity)} points`)] : []), ...badges(activity).map((b) => `★ ${b.name}`)],
    [
      { label: "Edit my profile", do: "profile", fields, set: { avatarUrl: user.avatarUrl } },
      ...(board ? [{ label: mine?.showOnLeaderboard ? "Hide me from the leaderboard" : "Show me on the leaderboard", do: "leaderboardShow", args: [!mine?.showOnLeaderboard] }] : []),
      { label: "Photo, password, data download and account deletion (website)", url: `${site}/dashboard` },
    ]
  );
}

async function tasks({ user }: Ctx) {
  if (!member(user)) return gone();
  const list = await getMyOpenTasks(user.id);
  return screen(
    "My tasks",
    list.length ? list.map((t) => `${t.title} · ${t.event.title} · ${t.status}`) : [good("Nothing on your plate.")],
    list.flatMap((t) => TASK_STATUSES.filter((s) => s !== t.status).map((s): Option => ({ label: `Move “${t.title}” to ${s}`, do: "task", args: [t.id, s] })))
  );
}

/* ---------- club ---------- */

async function news() {
  const all = await listAnnouncements();
  return screen("News", all.length ? all.slice(0, 10).flatMap((a) => [title(a.title), dim(formatDateTime(a.createdAt.toISOString())), a.body, ""]) : [dim("No news yet.")]);
}

async function polls({ user }: Ctx) {
  if (!member(user)) return gone();
  const all = (await listPolls()).slice(0, 8);
  const lines: Line[] = [];
  const options: Option[] = [];
  for (const p of all) {
    const r = await pollResults(p, user.id);
    lines.push("", title(`${p.question}${p.open ? "" : " (closed)"}`));
    p.options.forEach((o, i) => lines.push(`${r.mine === i ? "●" : "○"} ${o}  ${r.mine !== undefined || !p.open ? `· ${r.counts[i]}` : ""}`));
    if (p.open) p.options.forEach((o, i) => options.push({ label: `Vote “${o}” on: ${p.question.slice(0, 40)}`, do: "vote", args: [p.id], set: { choice: String(i) } }));
  }
  return screen("Polls", lines.length ? lines : [dim("No polls yet.")], options);
}

async function learn({ user }: Ctx) {
  const [tracks, progress] = await Promise.all([listTracks(), listProgress(user.id)]);
  return screen("Study tracks", tracks.length ? [] : [dim("No tracks yet.")], tracks.map((t) => ({ label: `${t.title} · ${progress.get(t.id)?.length ?? 0}/${t.steps.length} done`, go: ["track", t.id] })));
}

async function track({ user, arg }: Ctx) {
  const [tracks, progress] = await Promise.all([listTracks(), listProgress(user.id)]);
  const t = tracks.find((x) => x.id === arg);
  if (!t) return gone();
  const done = progress.get(t.id) ?? [];
  return screen(
    t.title,
    t.steps.map((s, i) => `${done.includes(i) ? "✔" : "·"} ${i + 1}. ${s}`),
    t.steps.map((s, i): Option => {
      const next = done.includes(i) ? done.filter((d) => d !== i) : [...done, i];
      return { label: `${done.includes(i) ? "Untick" : "Tick"} step ${i + 1}: ${s.slice(0, 50)}`, do: "tickSteps", args: [t.id], set: Object.fromEntries(next.map((n) => [`step${n}`, "on"])) };
    })
  );
}

async function findteam({ user }: Ctx) {
  const posts = await listTeamPosts();
  const people = await getUsersByIds(posts.map((p) => p.id));
  return screen(
    "Find a team",
    posts.length ? posts.flatMap((p) => [title(`${people.get(p.id)?.name ?? "Someone"}: ${p.looking}`), `Skills: ${p.skills}`, ...(p.staying ? [`Staying late: ${p.staying}`] : []), `Reach them: ${p.contact}`, ""]) : [dim("No posts yet.")],
    [
      { label: "Post that I'm looking", do: "teamPost", fields: [{ name: "looking", label: "What are you looking for?" }, { name: "skills", label: "Your skills" }, { name: "contact", label: "How to reach you" }, { name: "staying", label: "Can you stay late?", optional: true }] },
      ...(posts.some((p) => p.id === user.id) ? [{ label: "Remove my post", do: "removeTeamPost", args: [user.id], confirm: "Remove your post?" }] : []),
    ]
  );
}

async function projects({ user }: Ctx) {
  const all = (await listProjects()).filter((p) => p.status === "approved" || p.ownerId === user.id).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const people = await getUsersByIds(all.map((p) => p.ownerId));
  return screen(
    "Projects",
    all.length ? all.slice(0, 20).flatMap((p) => [title(`${p.title}${p.status === "pending" ? " (waiting for approval)" : ""}`), dim(`by ${people.get(p.ownerId)?.name ?? "a member"}`), p.summary, ...[p.url, p.repoUrl].filter(Boolean), ""]) : [dim("No projects yet.")],
    [
      { label: "Add my project", do: "addProject", fields: [{ name: "title", label: "Title" }, { name: "summary", label: "What it does" }, { name: "url", label: "Link", optional: true }, { name: "repoUrl", label: "Code link", optional: true }], set: { imageUrl: "" } },
      ...all.filter((p) => p.ownerId === user.id).map((p): Option => ({ label: `Remove ${p.title}`, do: "removeProject", args: [p.id], confirm: `Remove ${p.title}?` })),
    ]
  );
}

async function resources() {
  const [saved, { upcoming, past }] = await Promise.all([listResources(), listPublicEvents()]);
  const decks = [...upcoming, ...past].flatMap((e) => [e.slidesUrl && `${e.title} slides: ${e.slidesUrl}`, e.recordingUrl && `${e.title} recording: ${e.recordingUrl}`]).filter((v): v is string => Boolean(v));
  const lines = [...saved.map((r) => `${r.topic ? `[${r.topic}] ` : ""}${r.title}: ${r.url}`), ...decks];
  return screen("Resources", lines.length ? lines : [dim("Nothing yet.")]);
}

async function leaderboard({ user }: Ctx) {
  const [rsvps, projects] = await Promise.all([listAllRsvps(), listProjects()]);
  const activity = new Map<string, Activity>();
  const of = (id: string) => activity.get(id) ?? activity.set(id, { attended: 0, projects: 0 }).get(id)!;
  for (const r of rsvps) if (r.checkedInAt) of(r.userId).attended += 1;
  for (const p of projects) if (p.status === "approved") of(p.ownerId).projects += 1;
  const people = await getUsersByIds([...activity.keys()]);
  // Only people who asked to be listed.
  const rows = [...activity]
    .flatMap(([id, a]) => {
      const u = people.get(id);
      return u && u.status === "active" && u.showOnLeaderboard ? [{ id, name: u.name, score: points(a) }] : [];
    })
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, 25);
  return screen("Leaderboard", rows.length ? rows.map((r, i) => (r.id === user.id ? good(`${i + 1}. ${r.name} · ${r.score}`) : `${i + 1}. ${r.name} · ${r.score}`)) : [dim("Nobody is listed yet.")]);
}

async function store({ user, site }: Ctx) {
  const [all, orders, mine] = await Promise.all([listProducts(), listOrders(), listUserOrders(user.id)]);
  const lines: Line[] = all.filter((p) => p.active).flatMap((p) => {
    const theirs = orders.filter((o) => o.productId === p.id);
    const sizes = p.options.map((o) => ({ ...o, left: remaining(o, theirs) }));
    return [title(`${p.name} · ₹${priceFor(p, user.role)}`), p.description, dim(sizes.every((o) => o.left === 0) ? "Sold out" : sizes.filter((o) => o.label).map((o) => `${o.label}${o.left === null ? "" : ` (${o.left} left)`}`).join("  ")), ""];
  });
  const bought = mine.filter((o) => o.status !== "created").length;
  return screen("Store", [...(lines.length ? lines : [dim("Nothing on sale.")]), ...(bought ? [`You have ${bought} order${bought === 1 ? "" : "s"}. Pickup codes are on the website.`] : [])], [{ label: "Buy or see my orders (website)", url: `${site}/store` }]);
}

async function people() {
  const members = (await listTeam()).filter((u) => u.showOnTeamPage !== false);
  return screen("Our team", members.map((u) => `${u.name} · ${u.designation || u.role}${u.team ? ` · ${u.team}` : ""}`));
}

async function gallery({ site }: Ctx) {
  const { upcoming, past } = await listPublicEvents();
  const lines = [...upcoming, ...past].filter((e) => e.photoUrls.length).map((e) => `${e.title}: ${e.photoUrls.length} photos · ${site}/events/${e.slug}`);
  return screen("Gallery", lines.length ? lines : [dim("No photos yet.")], [{ label: "See the photos (website)", url: `${site}/gallery` }]);
}

async function sponsors() {
  const all = await listSponsors();
  return screen("Sponsors", all.length ? all.map((s) => `${s.name}${s.url ? `: ${s.url}` : ""}`) : [dim("None yet.")]);
}

async function apply({ user }: Ctx) {
  if (member(user)) return screen("Join a team", ["You're already a member."]);
  const found = await getApplication(user.id);
  return screen("Join a team", [...(found ? [warn(`Your application for ${found.team} is ${found.status}.`)] : []), `Teams: ${TEAMS.join(", ")}`], [
    { label: "Apply", do: "apply", fields: [{ name: "team", label: "Which team?" }, { name: "about", label: "About you (30 characters or more)" }] },
  ]);
}

const propose = async () => screen("Propose a talk", ["An admin reads every proposal."], [{ label: "Write a proposal", do: "propose", fields: [{ name: "title", label: "Title" }, { name: "about", label: "What it's about (30 characters or more)" }] }]);
const ask = async () => screen("Ask AI", ["Ask about the club and its events."], [{ label: "Ask a question", do: "ask", fields: [{ name: "question", label: "Your question" }] }]);
const more = async ({ site, user }: Ctx) =>
  screen("More", [`Calendar feed for your calendar app: ${site}/calendar.ics`, `Verify a certificate: ${site}/verify`], [
    { label: "Email me the newsletter", do: "newsletter", set: { email: user.email }, confirm: `Send a confirmation to ${user.email}?` },
    { label: "Contact the organisers (website)", url: `${site}/contact` },
    { label: "Calendar (website)", url: `${site}/calendar` },
  ]);

/* ---------- capture the flag ---------- */

async function ctf() {
  const all = (await listContests()).filter((c) => c.published);
  return screen("Capture the flag", all.length ? [] : [dim("No contests yet.")], all.slice(0, 10).map((c) => ({ label: `${c.title} · ${phaseOf(c)} · ${formatDateTime(c.startsAt.toISOString())}`, go: ["contest", c.id] })));
}

/** The same rules as the contest page: challenges show once your team is in and it has started. */
async function playing(user: Member, id: string) {
  const contest = /^[\w-]{1,40}$/.test(id) ? await getContest(id) : null;
  if (!contest?.published) return null;
  const phase = phaseOf(contest);
  const [team, data] = await Promise.all([teamOf(id, user.id), board(id)]);
  const open = phase === "ended" || (phase !== "upcoming" && Boolean(team));
  const solved = new Set(data.solves.filter((s) => s.teamId === team?.id).map((s) => s.challengeId));
  return { contest, phase, team, data, solved, challenges: open ? data.challenges.filter((c) => c.visible) : [] };
}

async function contest({ user, site, arg }: Ctx) {
  const p = await playing(user, arg);
  if (!p) return gone();
  const { contest, phase, team, data, solved, challenges } = p;
  const until = phase === "frozen" ? new Date(contest.endsAt.getTime() - contest.freezeMinutes * 60_000) : undefined;
  const { value } = scoreboard(data.teams, data.challenges, data.solves, data.unlocks);
  const rows = scoreboard(data.teams, data.challenges, data.solves, data.unlocks, until).rows;
  const options: Option[] = challenges.map((c) => ({ label: `${solved.has(c.id) ? "✔ " : ""}[${c.category}] ${c.title} · ${value.get(c.id) ?? c.points} pts`, go: ["challenge", `${contest.id}:${c.id}`] }));
  const agree: Field = { name: "agree", label: "Agree to the contest rules?", yes: true };
  if (!team && phase !== "ended") {
    if (contest.teamSize === 1) options.push({ label: "Enter the contest", do: "ctfEnter", args: [contest.id], fields: [agree] });
    else {
      options.push({ label: "Start a team", do: "ctfEnter", args: [contest.id], fields: [{ name: "name", label: "Team name" }, agree] });
      options.push({ label: "Join with a team code", do: "ctfEnter", args: [contest.id], fields: [{ name: "code", label: "Team code" }, agree] });
    }
  }
  if (team && phase === "upcoming") options.push({ label: "Leave my team", do: "ctfQuit", args: [contest.id], confirm: "Leave your team?" });
  options.push({ label: "Open on the website", url: `${site}/ctf/${contest.id}` });
  return screen(contest.title, [
    dim(`${phase} · ${formatDateTime(contest.startsAt.toISOString())} to ${formatDateTime(contest.endsAt.toISOString())}`),
    ...(contest.notice ? [warn(contest.notice)] : []),
    ...(contest.description ? [contest.description] : []),
    "", title("Rules"), contest.rules, "",
    ...(team ? [good(`Your team: ${team.name}${contest.teamSize > 1 ? ` · code ${team.code}` : ""}`)] : []),
    title("Scoreboard"),
    ...(rows.length ? rows.filter((r, i) => i < 10 || r.teamId === team?.id).map((r) => `${rows.indexOf(r) + 1}. ${r.name} · ${r.score}`) : [dim("No teams yet.")]),
  ], options);
}

async function challenge({ user, site, arg }: Ctx) {
  const [ctfId, id] = arg.split(":");
  const p = await playing(user, ctfId ?? "");
  const c = p?.challenges.find((x) => x.id === id);
  if (!p || !c) return gone();
  const answering = (p.phase === "running" || p.phase === "frozen") && Boolean(p.team) && !p.team!.banned;
  const opened = new Set(p.data.unlocks.filter((u) => u.teamId === p.team?.id && u.challengeId === c.id).map((u) => u.index));
  const options: Option[] = [];
  if (answering && !p.solved.has(c.id)) {
    options.push({ label: "Submit a flag", do: "ctfFlag", args: [ctfId, c.id], fields: [{ name: "flag", label: "Flag" }] });
    c.hints.forEach((h, i) => {
      if (!opened.has(i)) options.push({ label: `Open hint ${i + 1} (costs ${h.cost} points)`, do: "ctfHint", args: [ctfId, c.id, i], confirm: `Spend ${h.cost} points on a hint?` });
    });
  }
  if (c.fileName) options.push({ label: `Download ${c.fileName} (website)`, url: `${site}/ctf/${ctfId}` });
  return screen(c.title, [
    dim(c.category), c.description, ...c.links,
    ...c.hints.flatMap((h, i) => (opened.has(i) || p.phase === "ended" ? [warn(`Hint ${i + 1}: ${h.text}`)] : [])),
    ...(p.phase === "ended" && c.writeup ? ["", title("Writeup"), c.writeup] : []),
    ...(p.solved.has(c.id) ? ["", good("Your team solved this.")] : []),
  ], options);
}

/** Each page, and the feature switch that hides it. */
const SCREENS: Record<string, [(ctx: Ctx) => Promise<Screen>, FeatureKey?]> = {
  home: [home], events: [events], event: [event], questions: [questions], shifts: [shifts],
  tickets: [tickets], profile: [profile], tasks: [tasks], news: [news, "announcements"], polls: [polls, "polls"],
  learn: [learn, "learn"], track: [track, "learn"], findteam: [findteam, "teams"], projects: [projects, "projects"],
  resources: [resources, "resources"], leaderboard: [leaderboard, "leaderboard"], store: [store, "store"], people: [people],
  gallery: [gallery, "gallery"], sponsors: [sponsors, "sponsors"], apply: [apply, "apply"], propose: [propose, "propose"],
  ask: [ask, "ask"], more: [more], ctf: [ctf, "ctf"], contest: [contest, "ctf"], challenge: [challenge, "ctf"],
};

export async function screenFor(page: string, ctx: Ctx): Promise<Screen> {
  const found = Object.hasOwn(SCREENS, page) ? SCREENS[page] : undefined;
  if (!found) return gone();
  const [build, key] = found;
  if (key && !(await featureOn(key))) return screen("Switched off", ["The club has switched this off."]);
  return build(ctx);
}
