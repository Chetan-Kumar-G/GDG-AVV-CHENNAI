// Shapes that leave the server. Safe to import from client components.

export type Person = { id: string; name: string; avatarUrl: string; removed: boolean };

export const EVENT_KINDS = ["Workshop", "Study Jam", "Hackathon", "Talk", "Meetup", "Other"] as const;
export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;
export const TASK_STATUSES = ["todo", "doing", "done"] as const;

export type EventKind = (typeof EVENT_KINDS)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];

export type ClubEvent = {
  dayPlan: string;
  busArrives: string;
  busLeaves: string;
  schedule: string;
  speakers: string; // one a line, see parseSpeakers
  audience: string;
  takeaways: string; // one a line
  prerequisites: string; // one a line
  snacksOn: boolean;
  snackMenu: string;
  helpOn: boolean;
  room: string;
  floor: string;
  coordinatorIds: string[];
  id: string;
  title: string;
  slug: string;
  kind: EventKind;
  status: EventStatus;
  summary: string;
  description: string;
  venue: string;
  startsAt: string;
  endsAt: string | null;
  posterUrl: string;
  registrationUrl: string;
  lead: Person | null;
  capacity: number | null;
  price: number; // rupees, 0 = free
  memberPrice: number; // 0 = same as everyone
  teamSize: number; // 0 = sign up alone
  questions: string[];
  rules: string;
  videoUrls: string[];
  going: number;
  venueType: string;
  signupOpensAt: string | null;
  reservedSeats: string[];
  held: number; // seats kept for teammates who haven't booked yet
  premiumRows: number;
  premiumExtra: number;
  seatRows: number; // 0 = no seat choice
  seatsPerRow: number;
  takenSeats: string[];
  recap: string;
  resultsAt: string | null;
  results: string; // empty until resultsAt has passed
  resultsNotified: boolean;
  slidesUrl: string;
  recordingUrl: string;
  photoUrls: string[];
};

export type Task = {
  id: string;
  eventId: string;
  title: string;
  notes: string;
  status: TaskStatus;
  dueAt: string | null;
  assignee: Person | null;
  completedAt: string | null;
};

export type TaskWithEvent = Task & { event: { title: string; slug: string } };

export const KIND_COLORS: Record<EventKind, string> = {
  Workshop: "#4285F4",
  "Study Jam": "#34A853",
  Hackathon: "#EA4335",
  Talk: "#F9AB00",
  Meetup: "#4285F4",
  Other: "#5f6368",
};

export const TASK_COLUMNS: { status: TaskStatus; label: string; color: string }[] = [
  { status: "todo", label: "To do", color: "#5f6368" },
  { status: "doing", label: "Doing", color: "#4285F4" },
  { status: "done", label: "Done", color: "#34A853" },
];

export function isOverdue(t: Pick<Task, "dueAt" | "status">) {
  return t.status !== "done" && !!t.dueAt && new Date(t.dueAt).getTime() < Date.now();
}

const DEFAULT_HOURS = 3; // for events saved without an end time

export function eventEnd(e: Pick<ClubEvent, "startsAt" | "endsAt">) {
  return e.endsAt ? new Date(e.endsAt) : new Date(Date.parse(e.startsAt) + DEFAULT_HOURS * 3600_000);
}

export function happeningNow<T extends Pick<ClubEvent, "startsAt" | "endsAt" | "status">>(events: T[], now = Date.now()) {
  return events.filter((e) => e.status === "published" && Date.parse(e.startsAt) <= now && now < eventEnd(e).getTime());
}

/** Upcoming (soonest first) and past (latest first). An event is past once it has ended. */
export function splitByTime(events: ClubEvent[]) {
  const now = Date.now();
  const end = (e: ClubEvent) => eventEnd(e).getTime();
  return {
    upcoming: events.filter((e) => end(e) >= now).sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    past: events.filter((e) => end(e) < now).sort((a, b) => b.startsAt.localeCompare(a.startsAt)),
  };
}

/** Live questions are open from a day before an event until a day after it ends. */
export function questionsOpen(e: { status: string; startsAt: string; endsAt: string | null }, now = Date.now()) {
  const day = 24 * 3600_000;
  return e.status === "published" && now >= new Date(e.startsAt).getTime() - day && now <= eventEnd(e).getTime() + day;
}
