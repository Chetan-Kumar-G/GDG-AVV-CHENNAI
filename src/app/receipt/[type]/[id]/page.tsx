import { Suspense } from "react";
import { notFound } from "next/navigation";
import PrintButton from "@/components/portal/PrintButton";
import { requireUser } from "@/lib/auth/dal";
import { getEvent } from "@/lib/db/events";
import { getPayment } from "@/lib/db/payments";
import { getOrder } from "@/lib/db/swag";
import { getUser } from "@/lib/db/users";
import { site } from "@/lib/site";

export const metadata = { title: `Receipt · ${site.chapter}`, robots: { index: false } };

export default function ReceiptPage(props: PageProps<"/receipt/[type]/[id]">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading receipt…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function load(type: string, id: string) {
  if (!/^[\w]{8,100}$/.test(id)) return null;
  if (type === "ticket") {
    const p = await getPayment(id);
    if (!p || p.status === "created") return null;
    const title = (await getEvent(p.eventId))?.title ?? "Event";
    return { userId: p.userId, item: `Ticket: ${title}`, amount: p.amount, paidAt: p.paidAt, paymentId: p.paymentId, refunded: p.status === "refunded" };
  }
  if (type === "order") {
    const o = await getOrder(id);
    if (!o || o.status === "created") return null;
    const item = `${o.qty} × ${o.productName}${o.option ? ` (${o.option})` : ""}`;
    return { userId: o.userId, item, amount: o.amount, paidAt: o.paidAt, paymentId: o.paymentId, refunded: o.status === "refunded" };
  }
  return null;
}

async function Content({ params }: { params: PageProps<"/receipt/[type]/[id]">["params"] }) {
  const me = await requireUser();
  const { type, id } = await params;
  const r = await load(type, id);
  // Someone else's receipt looks the same as one that doesn't exist.
  if (!r || (r.userId !== me.id && me.role !== "admin")) notFound();
  const buyer = await getUser(r.userId);
  const rows = [
    ["Received from", buyer ? `${buyer.name} (${buyer.email})` : "Deleted account"],
    ["For", r.item],
    ["Amount", `₹${r.amount / 100}${r.refunded ? " (refunded)" : ""}`],
    ["Paid on", r.paidAt ? r.paidAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "-"],
    ["Payment reference", r.paymentId ?? "-"],
  ];
  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <div className="rounded-3xl bg-surface p-8 ring-1 ring-ink/10">
        <h1 className="text-2xl font-semibold">Payment receipt</h1>
        <p className="text-sm text-ink/60">
          {site.chapter}, {site.college}
        </p>
        <dl className="mt-6 space-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b border-ink/5 pb-2">
              <dt className="text-ink/60">{label}</dt>
              <dd className="break-all text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-ink/50">This is a payment receipt, not a tax invoice.</p>
      </div>
      <div className="mt-6 text-center print:hidden">
        <PrintButton />
      </div>
    </main>
  );
}
