import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { handOverSnack } from "@/app/actions/live";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import TicketScanner from "@/components/portal/TicketScanner";
import SiteFooter from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth/dal";
import { listProductOrders } from "@/lib/db/swag";
import { getUsersByIds } from "@/lib/db/users";
import { getEventBySlug } from "@/lib/events-data";
import { isHelper } from "@/lib/helpers";
import { site } from "@/lib/site";
import { snackProductId } from "@/lib/snacks";

export const metadata = { title: `Hand out snacks · ${site.chapter}` };

export default function PickupPage(props: PageProps<"/events/[slug]/pickup">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading orders…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/pickup">["params"] }) {
  const me = await requireUser();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!(await isHelper(me, event))) redirect("/dashboard");
  const paid = (await listProductOrders(snackProductId(event.id))).filter((o) => o.status === "paid").sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const people = await getUsersByIds(paid.map((o) => o.userId));

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-md px-4 py-10">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mb-5 mt-3 text-2xl font-semibold tracking-tight">Hand out snacks</h1>
        <TicketScanner check={handOverSnack.bind(null, event.id)} kind="pickup" />
        <h2 className="mt-8 text-lg font-semibold">{paid.length} waiting</h2>
        <ul className="mt-2 divide-y divide-ink/5 text-sm">
          {paid.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="font-mono font-semibold tracking-widest">{o.pickupCode}</span>
                <span className="block text-ink/60">
                  {people.get(o.userId)?.name ?? "Deleted account"}: {o.qty} × {o.snack}
                </span>
              </span>
              <ActionButton action={handOverSnack.bind(null, event.id, o.id)} variant="light" confirmText="Hand this order over?">
                Hand over
              </ActionButton>
            </li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
