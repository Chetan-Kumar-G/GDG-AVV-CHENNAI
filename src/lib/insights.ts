// The organiser dashboard's sums. Pure, so they can be tested.

type Event = { id: string; title: string; slug: string; startsAt: Date; endsAt: Date | null };
type Rsvp = { eventId: string; userId: string; status: string; checkedInAt: Date | null; rating: number | null };
type Payment = { eventId: string; amount: number; status: string };

const DEFAULT_MS = 3 * 3600_000; // events saved without an end time

export function summarise(events: Event[], rsvps: Rsvp[], payments: Payment[], now = Date.now()) {
  const rows = [...events]
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime())
    .map((e) => {
      const mine = rsvps.filter((r) => r.eventId === e.id);
      const ratings = mine.flatMap((r) => r.rating ?? []);
      return {
        id: e.id,
        title: e.title,
        slug: e.slug,
        startsAt: e.startsAt.toISOString(),
        ended: (e.endsAt?.getTime() ?? e.startsAt.getTime() + DEFAULT_MS) < now,
        going: mine.filter((r) => r.status === "going").length,
        attended: mine.filter((r) => r.checkedInAt).length,
        rating: ratings.length ? (ratings.reduce((n, v) => n + v, 0) / ratings.length).toFixed(1) : null,
        revenue: payments.filter((p) => p.eventId === e.id && p.status === "paid").reduce((n, p) => n + p.amount, 0) / 100,
      };
    });
  const sum = (list: typeof rows, key: "going" | "attended" | "revenue") => list.reduce((n, r) => n + r[key], 0);
  const ended = rows.filter((r) => r.ended);
  return {
    rows,
    totals: {
      going: sum(rows, "going"),
      attended: sum(rows, "attended"),
      endedGoing: sum(ended, "going"),
      endedAttended: sum(ended, "attended"),
      people: new Set(rsvps.filter((r) => r.checkedInAt).map((r) => r.userId)).size,
      // Includes money for events since deleted or unpublished.
      revenue: payments.filter((p) => p.status === "paid").reduce((n, p) => n + p.amount, 0) / 100,
    },
  };
}
