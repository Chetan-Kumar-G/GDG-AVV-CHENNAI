import { requireMember } from "@/lib/auth/dal";
import { toCsv } from "@/lib/csv";
import { listEventPayments } from "@/lib/db/payments";
import { listEventRsvps } from "@/lib/db/rsvps";
import { getUsersByIds } from "@/lib/db/users";
import { canManageBoard, getEventBySlug } from "@/lib/events-data";
import { formatDateTime } from "@/lib/time";

// The attendee list as a spreadsheet. Event leads get what they see on screen; contact details
// are added only for admins, as the privacy policy promises.
export async function GET(_req: Request, { params }: RouteContext<"/events/[slug]/attendees/export">) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event || !canManageBoard(me, event)) return new Response(null, { status: 404 });

  const rows = await listEventRsvps(event.id);
  const people = await getUsersByIds(rows.map((r) => r.userId));
  const admin = me.role === "admin";
  const paid = new Set((await listEventPayments(event.id)).filter((p) => p.status === "paid").map((p) => p.userId));
  // Answers are matched by question text, so editing the questions never shifts columns.
  const questions = [...new Set([...event.questions, ...rows.flatMap((r) => r.answers?.map((a) => a.q) ?? [])])];

  const table = [
    ["Name", ...(admin ? ["Email", "Phone", "Roll number", "Branch", "Year"] : []), "Status", "Paid", "Checked in", "Seat", "Team", "Team code", "Photos", "Lives", "Bus route", "Leaves at", "Room", ...questions],
    ...rows.map((r) => {
      const u = people.get(r.userId);
      return [
        u?.name ?? "Deleted account",
        ...(admin ? [u?.email ?? "", u?.phone ?? "", u?.rollNumber ?? "", u?.branch ?? "", u?.year ?? ""] : []),
        r.status === "held" ? "paying" : r.status,
        paid.has(r.userId) ? "yes" : "",
        r.checkedInAt ? formatDateTime(r.checkedInAt.toISOString()) : "",
        r.seat ?? "",
        r.teamName ?? "",
        r.teamId?.split("_")[1] ?? "",
        r.noPhotos ? "do not post" : "",
        r.commute ? (r.commute.kind === "day" ? "day scholar" : "hostel") : "",
        r.commute?.route ?? "",
        r.commute?.leaveAt ?? "",
        r.commute?.room ? "needed" : "",
        ...questions.map((q) => r.answers?.find((a) => a.q === q)?.a ?? ""),
      ];
    }),
  ];

  // The byte order mark tells Excel the file is UTF-8, so names in any script survive.
  return new Response(`﻿${toCsv(table)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}-attendees.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
