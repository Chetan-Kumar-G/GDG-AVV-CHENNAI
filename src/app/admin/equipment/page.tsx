import { Suspense } from "react";
import { deleteEquipment, equipmentBack } from "@/app/actions/ops";
import ActionButton from "@/components/portal/ActionButton";
import AdminTabs from "@/components/portal/AdminTabs";
import { EquipmentForm, LendForm } from "@/components/portal/OpsForms";
import PortalHeader from "@/components/portal/PortalHeader";
import SiteFooter from "@/components/SiteFooter";
import { requireAdmin } from "@/lib/auth/dal";
import { listItems } from "@/lib/db/ops";
import { listActiveMembers } from "@/lib/events-data";
import { site } from "@/lib/site";
import { toDateInput } from "@/lib/time";

export const metadata = { title: `Equipment · ${site.chapter}` };

export default function EquipmentPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";

async function Content() {
  const me = await requireAdmin();
  const [items, members] = await Promise.all([listItems(), listActiveMembers()]);
  const today = toDateInput(new Date().toISOString());
  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <AdminTabs active="equipment" />
        <h1 className="text-3xl font-semibold tracking-tight">Equipment</h1>
        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Add an item</h2>
          <EquipmentForm />
        </section>
        {items.length === 0 && <p className="mt-6 text-sm text-ink/50">Nothing listed yet.</p>}
        {items.map((item) => (
          <section key={item.id} className={card}>
            <h2 className="font-semibold">{item.name}</h2>
            {item.note && <p className="text-sm text-ink/60">{item.note}</p>}
            <div className="mt-3 space-y-3">
              {item.loan ? (
                <>
                  <p className="text-sm">
                    With {item.loan.name} since {item.loan.since}, due {item.loan.due}
                    {item.loan.due < today && <span className="ml-2 font-medium text-g-red">Overdue</span>}
                  </p>
                  <ActionButton action={equipmentBack.bind(null, item.id)}>Returned</ActionButton>
                </>
              ) : (
                <LendForm itemId={item.id} members={members.map((m) => ({ id: m.id, name: m.name }))} />
              )}
              <ActionButton action={deleteEquipment.bind(null, item.id)} variant="light" confirmText="Remove this item from the list?">
                Remove item
              </ActionButton>
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
