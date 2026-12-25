import { Suspense } from "react";
import { notFound } from "next/navigation";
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

  // Printed copies carry their own way to be checked. Needs the site's public address.
  const qr = siteUrl ? await QRCode.toDataURL(`${siteUrl}/certificate/${id}`, { width: 200, margin: 1 }) : "";

  // Only the person it belongs to is offered the button.
  const mine = (await optionalUser())?.id === r.userId;
  const linkedIn = `https://www.linkedin.com/profile/add?${new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: event.title,
    organizationName: site.chapter,
    issueYear: formatDate(event.startsAt.toISOString(), { year: "numeric" }),
    issueMonth: formatDate(event.startsAt.toISOString(), { month: "numeric" }),
    certId: id,
    ...(siteUrl ? { certUrl: `${siteUrl}/certificate/${id}` } : {}),
  })}`;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 print:max-w-none print:p-0">
      <article className="rounded-3xl border-8 border-double border-ink/20 bg-white px-8 py-16 text-center text-neutral-900 print:rounded-none">
        <p className="text-sm uppercase tracking-[0.3em] text-neutral-500">Certificate of {!r.role ? "attendance" : (PLACE_ROLES as readonly string[]).includes(r.role) ? "achievement" : "appreciation"}</p>
        <p className="mt-10 text-neutral-600">This is to certify that</p>
        <h1 className="mt-3 text-4xl font-semibold">{person.name}</h1>
        <p className="mt-6 text-neutral-600">{r.role ? WORDING[r.role] : "attended"}</p>
        <h2 className="mt-3 text-2xl font-semibold">{event.title}</h2>
        <p className="mt-3 text-neutral-600">
          on {formatDate(event.startsAt.toISOString(), { dateStyle: "long" })}
          {event.venue ? `, ${event.venue}` : ""}
        </p>
        <p className="mt-12 font-medium">{site.chapter}</p>
        <p className="text-sm text-neutral-500">{site.college}</p>
        {qr && (
          // eslint-disable-next-line @next/next/no-img-element -- generated on the server
          <img src={qr} alt="QR code to verify this certificate" width={96} height={96} className="mx-auto mt-8" />
        )}
        <p className="mt-4 break-all font-mono text-[11px] text-neutral-400">Certificate ID {id}</p>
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
