// How an event treats people who travel in every day. Pure, so it can be tested.

export const DAY_PLANS = {
  home: "Day scholars can attend and go home as usual",
  late: "Day scholars need to stay back late",
  hostel: "Day scholars need hostel accommodation",
} as const;
export type DayPlan = keyof typeof DAY_PLANS;
export const DAY_PLAN_KEYS = Object.keys(DAY_PLANS) as [DayPlan, ...DayPlan[]];
export const isDayPlan = (v: unknown): v is DayPlan => DAY_PLAN_KEYS.includes(v as DayPlan);

/** Travel details are only asked for when the event affects getting home. */
export const asksCommute = (plan: string) => plan === "late" || plan === "hostel";

export type Commute = { kind: "day" | "hostel"; route: string; leaveAt: string; room: boolean };

const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;
export const isTime = (v: string) => TIME.test(v);
const minutes = (v: string) => Number(v.split(":")[0]) * 60 + Number(v.split(":")[1]);

export function parseCommute(fields: Record<string, string>, plan: string): { commute: Commute } | { error: string } {
  const kind = (fields.commute ?? "").trim().toLowerCase();
  if (kind === "hostel" || kind === "hosteller") return { commute: { kind: "hostel", route: "", leaveAt: "", room: false } };
  if (kind !== "day") return { error: "Say whether you're a day scholar or a hosteller." };
  const leaveAt = (fields.leaveAt ?? "").trim();
  if (leaveAt && !isTime(leaveAt)) return { error: "Write the time you must leave like 16:30." };
  return { commute: { kind: "day", route: (fields.busRoute ?? "").trim().slice(0, 60), leaveAt, room: plan === "hostel" && fields.needsRoom === "on" } };
}

export const commuteText = (c: Commute) =>
  c.kind === "hostel" ? "Hosteller" : ["Day scholar", c.route && `bus ${c.route}`, c.leaveAt && `leaves ${c.leaveAt}`, c.room && "needs a room"].filter(Boolean).join(", ");

export type Item = { when: string; what: string; anywhere: boolean };

/** One item a line: "Day 1 10:00 | Kickoff | campus" (or "anywhere"). */
export const parseSchedule = (text: string): Item[] =>
  text.split("\n").flatMap((line) => {
    const [when = "", what = "", where = ""] = line.split("|").map((p) => p.trim());
    return when && what ? [{ when, what, anywhere: /^(anywhere|online|remote)$/i.test(where) }] : [];
  });

/** On-campus items timed before the first bus gets in or after the last one leaves. */
export function outsideBus(items: Item[], arrives: string, leaves: string) {
  return items.filter((i) => {
    const time = i.anywhere ? undefined : i.when.match(/(?:[01]?\d|2[0-3]):[0-5]\d/)?.[0];
    return Boolean(time) && ((isTime(arrives) && minutes(time!) < minutes(arrives)) || (isTime(leaves) && minutes(time!) > minutes(leaves)));
  });
}
