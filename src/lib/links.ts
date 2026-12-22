import { site } from "@/lib/site";

// Public addresses, from settings. Anything empty is simply not shown.
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
export const calendarId = process.env.GOOGLE_CALENDAR_ID ?? "";

export const links = {
  discord: site.discordUrl,
  telegram: site.telegramBot ? `https://t.me/${site.telegramBot.replace(/^@/, "")}` : "",
  googleCalendar: calendarId ? `https://calendar.google.com/calendar/embed?src=${encodeURIComponent(calendarId)}&ctz=Asia%2FKolkata` : "",
  // Add to Google Calendar: the real shared calendar if there is one, else subscribe to our feed.
  subscribeGoogle: calendarId
    ? `https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(calendarId)}`
    : siteUrl
      ? `https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(`${siteUrl.replace(/^https?:/, "webcal:")}/calendar.ics`)}`
      : "",
  // Apple, Outlook and other calendar apps.
  subscribeApple: siteUrl ? `${siteUrl.replace(/^https?:/, "webcal:")}/calendar.ics` : "",
};
