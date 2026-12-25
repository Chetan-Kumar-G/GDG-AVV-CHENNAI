import "server-only";
import { sendBatch } from "@/lib/db/newsletter";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/links";
import { site } from "@/lib/site";

export const newsletterReady = () => isEmailConfigured() && Boolean(siteUrl);

export const confirmMail = (email: string, token: string) =>
  sendEmail(
    { email, name: email },
    `Confirm your ${site.chapter} newsletter`,
    `Someone (hopefully you) asked for our newsletter at this address.\n\nConfirm here:\n${siteUrl}/newsletter/confirm?token=${token}\n\nIf it wasn't you, ignore this email and you won't hear from us.`,
    site.chapter
  );

export const sendNewsletter = () =>
  newsletterReady()
    ? sendBatch((to, m) =>
        sendEmail({ email: to.email, name: to.email }, m.subject, `${m.body}\n\n--\n${site.chapter}\nUnsubscribe: ${siteUrl}/newsletter/unsubscribe?token=${to.token}`, site.chapter)
      )
    : Promise.resolve(0);
