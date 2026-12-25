// The Telegram commands that need to know who you are. Private chats only.
import "server-only";
import { SOS, type SosKind } from "@/lib/assign";
import { getWifi } from "@/lib/db/access";
import * as live from "@/lib/db/live";
import { getRsvp } from "@/lib/db/rsvps";
import { getLink, redeemLinkCode, unlinkChat } from "@/lib/db/telegram-link";
import { getUser } from "@/lib/db/users";
import { eventEnd, type ClubEvent } from "@/lib/events";
import { listPublicEvents } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import { siteUrl } from "@/lib/links";
import { toMember, type Member } from "@/lib/members";
import { rateLimit } from "@/lib/rate-limit";
import { sendSos } from "@/lib/sos";
import { formatDateTime } from "@/lib/time";
import { after } from "next/server";

export const ACCOUNT_COMMANDS = ["link", "unlink", "myevents", "sos", "done", "requests", "wifi"];

const HOW = () => `First link your account: open ${siteUrl}/dashboard, get a Telegram code, then send /link followed by the code.`;

export async function accountReply(chatId: number, command: string, text: string) {
  if (chatId < 0) return "Send me that in a private chat.";
  if (!(await rateLimit("telegram", String(chatId), 30, 10 * 60))) return "Slow down a little, and try again in a few minutes.";

  if (command === "link") {
    if (!(await rateLimit("tglink", String(chatId), 5, 10 * 60))) return "Too many tries. Wait ten minutes.";
    return text && (await redeemLinkCode(text, chatId))
      ? "Linked. Alerts will arrive here. Try /myevents. /unlink to stop."
      : `That code didn't work. Codes last ten minutes.\n\n${HOW()}`;
  }
  if (command === "unlink") {
    await unlinkChat(chatId);
    return "Unlinked. This chat no longer knows your account.";
  }

  const link = await getLink(chatId);
  const user = link && (await getUser(link.userId));
  if (!link || !user || user.status !== "active" || user.sessionVersion !== link.sv) return HOW();
  const me = toMember(user);
  const { going, running, now } = await mine(me);

  if (command === "myevents") {
    const all = [...new Set([...running, ...going])];
    if (!all.length) return "You have no upcoming events. /events shows what's on.";
    return all.map((e) => `${e.title}\n${formatDateTime(e.startsAt)}${place(e)}\n${running.includes(e) ? "You're helping run it" : "You're going"}\n${siteUrl}/events/${e.slug}`).join("\n\n");
  }
  if (command === "wifi") {
    const lines = await Promise.all(
      now.map(async (e) => {
        const wifi = await getWifi(e.id);
        return wifi?.name ? `${e.title}\nNetwork: ${wifi.name}${wifi.password ? `\nPassword: ${wifi.password}` : ""}` : "";
      })
    );
    return lines.filter(Boolean).join("\n\n") || "No Wi-Fi details for an event of yours today.";
  }
  if (command === "sos") {
    const event = now.find((e) => going.includes(e));
    if (!event) return "Help requests open 12 hours before an event you've signed up for.";
    const [first = "", ...rest] = text.split(/\s+/);
    const known = first.toLowerCase() in SOS;
    const where = (known ? rest.join(" ") : text).trim().slice(0, 60);
    if (!(await rateLimit("sos", me.id, 10, 60 * 60))) return "Too many requests. Find an organiser in person.";
    const sent = await sendSos(me, event.id, known ? (first.toLowerCase() as SosKind) : "other");
    if ("error" in sent) return sent.error!;
    if (where) await live.setHelpPlace(live.helpId(event.id, `sos-${me.id}`), where);
    after(sent.notify);
    return `${sent.rep ? `${sent.rep} has been assigned to you.` : "Your request is in. An organiser will pick it up."}${where ? "" : "\nSay where you are: /sos back row"}\n/done once you're sorted.`;
  }
  if (command === "done") {
    let closed = 0;
    for (const e of now) {
      const id = live.helpId(e.id, `sos-${me.id}`);
      const h = await live.getHelp(id);
      if (h && h.status !== "done") {
        await live.closeHelp(id);
        closed += 1;
      }
    }
    return closed ? "Closed. Glad you're sorted." : "You have no open help request.";
  }
  // requests
  const helping = now.filter((e) => running.includes(e));
  if (!helping.length) return "You aren't running an event today.";
  const blocks = await Promise.all(
    helping.map(async (e) => {
      const open = await live.listHelp(e.id);
      const rows = open.map((h) => `• ${h.name}${h.place ? `, ${h.place}` : ""}: ${h.topic} (${h.status === "claimed" ? h.mentorName || "taken" : "waiting"})`);
      return `${e.title}\n${rows.join("\n") || "No open requests."}\n${siteUrl}/events/${e.slug}/help`;
    })
  );
  return blocks.join("\n\n");
}

const place = (e: ClubEvent) => [e.venue, e.room && `room ${e.room}`, e.floor && `floor: ${e.floor}`].filter(Boolean).map((v) => ` · ${v}`).join("");

/** Upcoming events this person is going to or runs; `now` = running or starting within 12 hours. */
async function mine(me: Member) {
  const upcoming = (await listPublicEvents()).upcoming.filter((e) => e.status === "published" && eventEnd(e) > new Date()).slice(0, 20);
  const flags = await Promise.all(upcoming.map(async (e) => ({ e, going: (await getRsvp(e.id, me.id))?.status === "going", runs: await isHelper(me, e) })));
  const going = flags.filter((f) => f.going).map((f) => f.e);
  const running = flags.filter((f) => f.runs).map((f) => f.e);
  const soon = Date.now() + 12 * 3600_000;
  const now = upcoming.filter((e) => Date.parse(e.startsAt) < soon && (going.includes(e) || running.includes(e)));
  return { going, running, now };
}
