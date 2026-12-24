// Two events booked into the same room at the same time. Pure, so it can be tested.

type Booking = { id: string; title: string; venue: string; venueType?: string; status: string; startsAt: string; endsAt?: string | null };

const room = (venue: string) => venue.toLowerCase().replace(/[^a-z0-9]+/g, "");
// An event with no end time is taken to run for two hours.
const span = (e: Booking) => [Date.parse(e.startsAt), e.endsAt ? Date.parse(e.endsAt) : Date.parse(e.startsAt) + 2 * 3600_000];

export function findClashes<T extends Booking>(event: Booking, others: T[]) {
  if (event.status === "cancelled" || event.venueType === "online" || !room(event.venue)) return [];
  const [start, end] = span(event);
  return others.filter((o) => {
    if (o.id === event.id || o.status === "cancelled" || room(o.venue) !== room(event.venue)) return false;
    const [from, to] = span(o);
    return start < to && from < end;
  });
}
