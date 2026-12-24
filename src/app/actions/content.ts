"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { logAction } from "@/lib/db/audit";
import * as content from "@/lib/db/content";
import { dbErrorState, formObject, fromZod, optionalUrl, type FormState } from "@/lib/forms";
import { parseDateInput } from "@/lib/time";

const link = optionalUrl.refine((v) => v !== "", "Required");
const sponsor = z.object({ name: z.string().trim().min(2, "Too short").max(80), url: optionalUrl, logoUrl: optionalUrl });
const resource = z.object({ title: z.string().trim().min(2, "Too short").max(120), url: link, topic: z.string().trim().max(40) });
const coupon = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,20}$/, "3 to 20 letters or numbers"),
  percent: z.coerce.number("Enter a number").int().min(1, "At least 1").max(90, "At most 90"),
  expires: z.string(),
});

async function save<T>(schema: z.ZodType<T>, fd: FormData, write: (data: T) => Promise<string>): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = schema.safeParse(formObject(fd));
  if (!parsed.success) return fromZod(parsed.error);
  try {
    await logAction(me, await write(parsed.data));
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Added." };
}

export async function addSponsor(_prev: FormState, fd: FormData) {
  return save(sponsor, fd, async (d) => (await content.addSponsor(d), `Added sponsor ${d.name}`));
}
export async function addResource(_prev: FormState, fd: FormData) {
  return save(resource, fd, async (d) => (await content.addResource(d), `Added resource ${d.title}`));
}
export async function addCoupon(_prev: FormState, fd: FormData) {
  return save(coupon, fd, async (d) => {
    const day = d.expires ? parseDateInput(d.expires) : null;
    // Valid through the whole of the chosen day.
    await content.saveCoupon(d.code, d.percent, day && new Date(day.getTime() + 24 * 3600_000));
    return `Saved coupon ${d.code} (${d.percent}% off)`;
  });
}

export async function removeContent(kind: content.Kind, id: string, label: string): Promise<FormState> {
  const me = await requireAdmin();
  if (!["sponsors", "resources", "coupons"].includes(kind) || !/^[A-Za-z0-9]{3,20}$/.test(id)) return { error: "Unknown item." };
  try {
    await content.removeItem(kind, id);
    await logAction(me, `Removed ${kind.slice(0, -1)} ${String(label).slice(0, 80)}`);
  } catch (err) {
    return dbErrorState(err);
  }
  refresh();
  return { ok: "Removed." };
}
