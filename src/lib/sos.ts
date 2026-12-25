// The one-press help request, shared by the website and the Telegram bot.
import "server-only";
import { SOS, type SosKind } from "@/lib/assign";
import * as live from "@/lib/db/live";
import { getRsvp } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import { postDiscord } from "@/lib/discord";
import { sendEmail } from "@/lib/email";
import { eventEnd } from "@/lib/events";
import { getEventById } from "@/lib/events-data";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";
import { telegramUsers } from "@/lib/tg-notify";

/** `notify` tells the representative. Call it after replying, so the person isn't kept waiting. */
export async function sendSos(me: { id: string; name: string }, eventId: string, kind: SosKind) {
  const event = await getEventById(eventId);
  if (!event || event.status !== "published" || eventEnd(event) < new Date()) return { error: "This event is over." };
  const rsvp = await getRsvp(eventId, me.id);
  if (rsvp?.status !== "going") return { error: "Sign up for the event first." };
  // Coordinators take these; with none assigned it falls to the event lead.
  const ids = event.coordinatorIds.length ? event.coordinatorIds : event.lead ? [event.lead.id] : [];
  const people = await getUsersByIds(ids);
  const reps = [...people.values()].filter((u) => u.status === "active").map((u) => ({ id: u.id, name: u.name }));
  const who = rsvp.seat ? `${me.name} (seat ${rsvp.seat})` : me.name;
  const already = await live.getHelp(live.helpId(eventId, `sos-${me.id}`));
  if (already && already.status !== "done") return { rep: already.mentorName, notify: async () => {} };
  const rep = await live.raiseSos(eventId, me.id, who, SOS[kind], reps);

  const notify = async () => {
    const link = `${siteUrl}/events/${event.slug}/help`;
    const to = rep && people.get(rep.id);
    if (to) {
      await telegramUsers([to.id], `🆘 ${SOS[kind]} at ${event.title}\n${who} needs you.\n\n${link}\n/requests to see where they are.`);
      await sendEmail({ email: to.email, name: to.name }, `${SOS[kind]}: ${event.title}`, `${who} needs you at ${event.title}.\n\n${link}`, site.chapter).catch((err) => console.error("[email]", err));
    }
    // The organisers' own channel. No names: who asked stays on the website.
    await postDiscord(process.env.DISCORD_STAFF_WEBHOOK_URL, `🆘 ${event.title}: ${SOS[kind]}. ${rep ? "Someone is assigned." : "Nobody is assigned yet."}\n${link}`);
  };
  return { rep: rep?.name ?? "", notify };
}
