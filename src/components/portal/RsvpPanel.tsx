import Sticker from "@/components/brand/Sticker";
import Link from "next/link";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { priceFor } from "@/lib/pricing";
import { confirmPayment, startPayment } from "@/app/actions/payments";
import { cancelRsvp, saveCommute } from "@/app/actions/rsvp";
import CommuteFields from "./CommuteFields";
import SimpleForm from "./SimpleForm";
import { asksCommute, busBuddies, commuteText } from "@/lib/dayplan";
import { getUsersByIds } from "@/lib/db/users";
import SignupFields from "./SignupFields";
import SignupForm from "./SignupForm";
import { optionalUser } from "@/lib/auth/dal";
import { getRsvp, listEventRsvps, waitlistPlace } from "@/lib/db/rsvps";
import { eventEnd, type ClubEvent } from "@/lib/events";
import { razorpayKeys } from "@/lib/razorpay";
import PayButton from "./PayButton";
import { siteUrl } from "@/lib/links";
import ActionButton from "./ActionButton";
import ChangeSeatForm from "./ChangeSeatForm";
import SeatChooser from "./SeatChooser";
import SeatCount from "./SeatCount";
import ScratchCard from "./ScratchCard";
import { getGift } from "@/lib/db/gifts";
import { EventTicket, NameBadge } from "@/components/EventPass";
import { seatPlan } from "@/lib/venues";
import FeedbackForm from "./FeedbackForm";
import NotifyButton from "./NotifyButton";
import PhotoChoice from "./PhotoChoice";
import { isWatching } from "@/lib/db/watchers";
import { isEmailConfigured } from "@/lib/email";
import { ForgetTicket, SaveTicket } from "./OfflineTickets";
import { formatDateTime } from "@/lib/time";

async function origin() {
  if (siteUrl) return siteUrl;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

/** Sign-up, ticket, certificate and feedback for one event, depending on who is looking. */
export default async function RsvpPanel({ event }: { event: ClubEvent }) {
  if (event.status !== "published") return null;
  const past = eventEnd(event) < new Date();
  // An outside registration link replaces sign-up on this site.
  if (event.registrationUrl && !past) return null;

  const user = await optionalUser();
  const mine = user ? await getRsvp(event.id, user.id) : null;
  const left = event.capacity ? Math.max(0, event.capacity - event.going - event.held) : null;
  if (past && !mine?.checkedInAt) return null;
  const place = mine?.status === "waitlist" && !past ? await waitlistPlace(event.id, mine.userId) : 0;
  const plan = seatPlan(event);
  const gift = user && mine ? await getGift(event.id, user.id) : null;
  const card = gift && <ScratchCard eventId={event.id} prize={gift.prize} scratched={Boolean(gift.scratchedAt)} />;
  const bands = { premiumRows: event.premiumRows, premiumExtra: event.premiumExtra };
  const seats = { going: event.going, held: event.held, capacity: event.capacity, taken: event.takenSeats, mine: mine?.seat ?? "" };
  // Signing up (or still paying): the seat map goes inside whichever form they'll send.
  const booking = !mine || mine.status === "held";
  // Signed in and able to book: the map sits in the form and carries the live count itself.
  const mapInForm = Boolean(user && booking && plan && (left !== 0 || mine) && (event.price === 0 || razorpayKeys()));
  // Before sign-up opens, the only thing to do is ask to be told.
  if (!mine && !past && event.signupOpensAt && new Date(event.signupOpensAt) > new Date()) {
    return (
      <section className="mt-6 space-y-3 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
        <p className="font-medium">Sign-up opens {formatDateTime(event.signupOpensAt)}.</p>
        {!user ? (
          <Link href="/login" className="inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
            Sign in to be told
          </Link>
        ) : (
          isEmailConfigured() && <NotifyButton eventId={event.id} watching={await isWatching(event.id, user.id)} />
        )}
      </section>
    );
  }
  const fields = (
    <>
      {user && booking && plan && (left !== 0 || mine) && <SeatChooser eventId={event.id} plan={plan} first={seats} {...bands} />}
      <SignupFields questions={event.questions} teamSize={event.teamSize} answers={mine?.answers} team={mine?.teamName} together={Boolean(plan) && event.price === 0} noPhotos={mine?.noPhotos} rules={event.rules} dayPlan={event.dayPlan} commute={mine?.commute} />
    </>
  );

  return (
    <section className="mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5">
      {user && mine?.status !== "going" && <ForgetTicket eventId={event.id} />}
      {past && mine ? (
        <div className="space-y-5">
          <p className="font-medium">You were there.</p>
          {card}
          <Link href={`/certificate/${mine.certificateId}`} className="inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface">
            Get your certificate
          </Link>
          <FeedbackForm eventId={event.id} rating={mine.rating} comment={mine.comment} />
        </div>
      ) : (
        <div className="space-y-4">
          {event.price > 0 && <p className="text-2xl font-semibold">₹{priceFor(event, user?.role ?? "guest")}</p>}
          {event.price > 0 && event.memberPrice > 0 && (
            <p className="text-xs text-ink/60">{user && user.role !== "guest" ? `Member price. Others pay ₹${event.price}.` : `Members pay ₹${event.memberPrice}.`}</p>
          )}
          {!mapInForm && <SeatCount eventId={event.id} first={seats} />}
          {!user && plan && <SeatChooser eventId={event.id} plan={plan} first={seats} {...bands} readOnly noCount />}
          {!user ? (
            <Link href="/login" className="inline-flex rounded-full bg-ink px-6 py-3 text-sm font-medium text-surface">
              Sign in to RSVP
            </Link>
          ) : event.price > 0 && (!mine || mine.status === "held") ? (
            !razorpayKeys() ? (
              <p className="text-sm text-ink/60">Online payment isn&apos;t open yet. Please check back soon.</p>
            ) : !mine && left === 0 ? (
              <p className="font-medium">Sold out.</p>
            ) : (
              <>
                <PayButton
                  start={startPayment.bind(null, event.id)}
                  confirm={confirmPayment}
                  label={`Pay ₹${priceFor(event, user?.role ?? "guest")} and register`}
                  cancelled="Payment cancelled. You haven't been charged, and your seat is held for a few minutes."
                >
                  {fields}
                  <input name="coupon" placeholder="Coupon code (optional)" aria-label="Coupon code" maxLength={20} className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px] uppercase" />
                </PayButton>
                <p className="text-xs text-ink/50">
                  Payments are handled by Razorpay. See the{" "}
                  <Link href="/refunds" className="underline">
                    refund policy
                  </Link>
                  .
                </p>
              </>
            )
          ) : !mine ? (
            <SignupForm eventId={event.id} label={left === 0 ? "Join the waitlist" : "I'm going"}>
              {fields}
            </SignupForm>
          ) : (
            <>
              {card}
              {mine.checkedInAt ? (
                <>
                  <p className="font-medium text-success">You&apos;re checked in. Enjoy the event.</p>
                  <EventTicket title={event.title} when={formatDateTime(event.startsAt)} venue={event.venue} seat={mine.seat ?? ""} holder={user.name} used />
                  <NameBadge {...badge(user, event)} />
                </>
              ) : mine.status === "waitlist" ? (
                <p className="font-medium">
                  {place === 1 ? "You're next on the waitlist." : `You're number ${place} on the waitlist.`} If someone drops out, your ticket appears here.
                </p>
              ) : (
                <>
                  <Ticket code={mine.code} event={event} seat={mine.seat ?? ""} holder={user.name} />
                  <NameBadge {...badge(user, event)} />
                </>
              )}
              {plan && mine.status === "going" && (
                <>
                  <p className="text-sm">{mine.seat ? <>Your seat: <strong>{mine.seat}</strong></> : "You haven't chosen a seat yet."}</p>
                  {!mine.checkedInAt && (
                    <details open={!mine.seat}>
                      <summary className="cursor-pointer text-sm text-g-blue">{mine.seat ? "Change seat" : "Choose a seat"}</summary>
                      <div className="mt-3">
                        <ChangeSeatForm eventId={event.id}>
                          <SeatChooser eventId={event.id} plan={plan} first={seats} {...bands} noCount />
                        </ChangeSeatForm>
                      </div>
                    </details>
                  )}
                </>
              )}
              {mine.teamId && (
                <p className="text-sm">
                  Team <span className="font-medium">{mine.teamName}</span>. Teammates join with the code{" "}
                  <span className="font-mono font-semibold tracking-widest">{mine.teamId.split("_")[1]}</span>
                </p>
              )}
              {mine.paid && !mine.checkedInAt && (
                <p className="text-xs text-ink/50">
                  Can&apos;t make it? See the{" "}
                  <Link href="/refunds" className="underline">
                    refund policy
                  </Link>
                  .
                </p>
              )}
              {asksCommute(event.dayPlan) && (
                <details open={!mine.commute}>
                  <summary className="cursor-pointer text-sm text-g-blue">{mine.commute ? `Travel: ${commuteText(mine.commute)}` : "Add your travel details"}</summary>
                  <div className="mt-3">
                    <SimpleForm action={saveCommute.bind(null, event.id)} label="Save travel details">
                      <CommuteFields dayPlan={event.dayPlan} commute={mine.commute} />
                    </SimpleForm>
                  </div>
                </details>
              )}
              {mine.teamId && asksCommute(event.dayPlan) && <TeamTravel eventId={event.id} teamId={mine.teamId} />}
              {asksCommute(event.dayPlan) && mine.commute?.share && <BusBuddies eventId={event.id} userId={mine.userId} />}
              <PhotoChoice eventId={event.id} noPhotos={Boolean(mine.noPhotos)} />
              {!mine.checkedInAt && !mine.paid && (
                <ActionButton action={cancelRsvp.bind(null, event.id)} variant="light" confirmText="Give up your place?">
                  Cancel my place
                </ActionButton>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** When teammates have to leave, so a team can plan around it. Seen by that team only. */
async function TeamTravel({ eventId, teamId }: { eventId: string; teamId: string }) {
  const team = (await listEventRsvps(eventId)).filter((r) => r.teamId === teamId);
  const people = await getUsersByIds(team.map((r) => r.userId));
  return (
    <ul className="space-y-1 text-sm text-ink/70">
      {team.map((r) => (
        <li key={r.id}>
          {people.get(r.userId)?.name ?? "Deleted account"}: {r.commute ? commuteText(r.commute) : "no travel details yet"}
        </li>
      ))}
    </ul>
  );
}

async function BusBuddies({ eventId, userId }: { eventId: string; userId: string }) {
  const going = (await listEventRsvps(eventId)).filter((r) => r.status === "going");
  const mine = going.find((r) => r.userId === userId);
  const others = mine ? busBuddies(mine, going) : [];
  const people = await getUsersByIds(others.map((r) => r.userId));
  return (
    <p className="text-sm text-ink/70">
      {others.length ? `On your bus route: ${others.map((r) => people.get(r.userId)?.name ?? "Deleted account").join(", ")}` : "Nobody else on your route is sharing yet."}
    </p>
  );
}

/** What goes on the name badge. */
const badge = (user: { name: string; role: string; designation: string; avatarUrl: string }, event: ClubEvent) => ({
  name: user.name,
  role: user.role === "guest" ? "Attendee" : user.designation,
  event: event.title,
  when: formatDateTime(event.startsAt),
  photo: user.avatarUrl,
});

async function Ticket({ code, event, seat, holder }: { code: string; event: ClubEvent; seat: string; holder: string }) {
  const src = await QRCode.toDataURL(`${await origin()}/checkin/${code}`, { width: 440, margin: 2 });
  return (
    <div>
      <Sticker name="assembly" className="mx-auto w-44" />
      <p className="font-medium">You&apos;re going. Show this at the door:</p>
      <EventTicket title={event.title} when={formatDateTime(event.startsAt)} venue={event.venue} seat={seat} holder={holder} qr={src} />
      <SaveTicket
        eventId={event.id}
        title={event.title}
        when={formatDateTime(event.startsAt)}
        venue={event.venue}
        seat={seat}
        ends={eventEnd(event).toISOString()}
        qr={src}
      />
    </div>
  );
}
