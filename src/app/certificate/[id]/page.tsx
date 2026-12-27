import { Suspense } from "react";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { siteUrl } from "@/lib/links";
import { connection } from "next/server";
import PrintButton from "@/components/portal/PrintButton";
import { optionalUser } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/firestore";
import { getEvent } from "@/lib/db/events";
import { findByCertificate } from "@/lib/db/rsvps";
import { getRoleCert, PLACE_ROLES, type CertRole, type PlaceRole } from "@/lib/db/ops";
import { getUser } from "@/lib/db/users";
import { eventEnd } from "@/lib/events";
import { site } from "@/lib/site";
import { formatDate } from "@/lib/time";
import Lockup from "@/components/brand/Lockup";
import { KIND_TONES, PALETTES, shapes, type Palette } from "@/lib/brand";

export const metadata = { title: `Certificate · ${site.chapter}`, robots: { index: false, follow: false } };

// Anyone with the link can check it is genuine: it is read from the live database every time.
export default function CertificatePage(props: PageProps<"/certificate/[id]">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Checking certificate…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

const WORDING: Record<CertRole | PlaceRole, string> = {
  Volunteer: "volunteered at",
  Speaker: "spoke at",
  Organiser: "helped organise",
  "1st place": "won 1st place at",
  "2nd place": "won 2nd place at",
  "3rd place": "won 3rd place at",
};

const certificateArt = ({ core, halftone, pastel }: Palette) =>
  shapes.slashes(20, 10, 100, core) +
  shapes.dots(240, 36, 24, 2, halftone, true) +
  shapes.block(70, 135, 280, 190, halftone) +
  shapes.arrow(30, 130, 190, true) +
  shapes.hash(300, 280, 52) +
  shapes.scallops(70, 360, 35, 4) +
  shapes.globe(50, 390, 46).replace(/fill="none"/, `fill="${pastel}"`) +
  shapes.pill(95, 430, 255, 30, core);

async function Content({ params }: { params: PageProps<"/certificate/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  if (!isDbConfigured() || !/^[\w-]{22}$/.test(id)) notFound();
  const attendance = await findByCertificate(id);
  // Either for attending (only once checked in) or for running the event.
  const r = attendance ? (attendance.checkedInAt ? { ...attendance, role: null as CertRole | PlaceRole | null } : null) : await getRoleCert(id);
  if (!r) notFound();
  const [event, person] = await Promise.all([getEvent(r.eventId), getUser(r.userId)]);
  if (!event || !person || event.status !== "published") notFound();
  if (eventEnd({ startsAt: event.startsAt.toISOString(), endsAt: event.endsAt?.toISOString() ?? null }) > new Date()) notFound();

  // Signed by whoever ran it: the event lead, or whoever created it. Preferably not the person it's for.
  const signers = [event.lead, event.createdBy].filter((s): s is string => Boolean(s));
  const signer = signers.find((s) => s !== r.userId) ?? signers[0];
  const organiser = signer ? await getUser(signer) : null;
  // The full address, so a printed copy can be checked. Falls back to the one this page was asked for on.
  let base = siteUrl;
  if (!base) {
    const h = await headers();
    base = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  }
  const verifyUrl = `${base}/certificate/${id}`;
  const palette = PALETTES[KIND_TONES[event.kind]];

  // Printed copies carry their own way to be checked.
  const qr = await QRCode.toDataURL(verifyUrl, { width: 200, margin: 1 });

  // Only the person it belongs to is offered the button.
  const mine = (await optionalUser())?.id === r.userId;
  const linkedIn = `https://www.linkedin.com/profile/add?${new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: event.title,
    organizationName: site.chapter,
    issueYear: formatDate(event.startsAt.toISOString(), { year: "numeric" }),
    issueMonth: formatDate(event.startsAt.toISOString(), { month: "numeric" }),
    certId: id,
    certUrl: verifyUrl,
  })}`;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 print:max-w-none print:p-0">
      <style>{"@page { size: A4 landscape; margin: 8mm; }"}</style>
      {/* Laid out like the chapter's official certificate template. */}
      <article
        className="relative grid overflow-hidden rounded-3xl text-[#1e1e1e] [-webkit-print-color-adjust:exact] [print-color-adjust:exact] sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] print:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] print:rounded-none"
        style={{ background: palette.pastel }}
      >
        <div className="p-8 sm:p-12 print:p-12">
          <p className="text-3xl font-bold leading-tight sm:text-4xl">
            Certificate of {!r.role ? "Participation" : (PLACE_ROLES as readonly string[]).includes(r.role) ? "Achievement" : "Appreciation"}
          </p>
          <Lockup color={palette.core} className="mt-3" />
          <p className="mt-10">This document certifies that</p>
          <h1 className="mt-2 text-4xl font-bold">{person.name}</h1>
          <p className="mt-4 max-w-md leading-relaxed">
            has successfully {r.role ? WORDING[r.role] : "attended and contributed to"} <strong>{event.title}</strong>, hosted by{" "}
            <strong>
              {site.chapter}, {site.college}
            </strong>{" "}
            on <strong>{formatDate(event.startsAt.toISOString(), { dateStyle: "long" })}</strong>
            {event.venue ? ` at ${event.venue}` : ""}.
          </p>
          <div className="mt-14 flex flex-wrap items-end justify-between gap-6">
            <div className="min-w-56">
              <p className="px-1 pb-1 font-serif text-2xl italic">{organiser?.name ?? site.chapter}</p>
              <p className="border-t border-[#1e1e1e] pt-2 text-sm">
                {organiser?.name ?? site.chapter}
                <span className="block text-xs text-[#1e1e1e]/60">Organiser, {site.chapter}</span>
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- generated on the server */}
            <img src={qr} alt="QR code to verify this certificate" width={88} height={88} className="rounded-lg" />
          </div>
          <p className="mt-4 break-all font-mono text-[11px] text-[#1e1e1e]/70">
            Certificate ID {id}
            <br />
            Verify at{" "}
            <a href={verifyUrl} className="underline">
              {verifyUrl}
            </a>
          </p>
        </div>
        <svg viewBox="0 0 380 500" aria-hidden="true" className="hidden h-full w-full p-6 sm:block print:block" dangerouslySetInnerHTML={{ __html: certificateArt(palette) }} />
      </article>
      <div className="mt-6 text-center print:hidden">
        <PrintButton />
        {mine && (
          <a href={linkedIn} target="_blank" rel="noopener noreferrer" className="ml-3 inline-block rounded-full px-6 py-3 text-sm font-medium ring-1 ring-ink/20">
            Add to LinkedIn
          </a>
        )}
        <p className="mt-2 text-sm text-ink/60">Choose “Save as PDF” to download it. This page is the proof that it is genuine.</p>
      </div>
    </main>
  );
}
