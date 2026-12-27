import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { giveGifts, handOverGift, takeBackGift } from "@/app/actions/gifts";
import { listEventGifts } from "@/lib/db/gifts";
import { listEventRsvps } from "@/lib/db/rsvps";
import { addCoordinator, editSnack, moveSnacks, removeCoordinator, setSnackSales } from "@/app/actions/manage";
import ActionButton from "@/components/portal/ActionButton";
import PortalHeader from "@/components/portal/PortalHeader";
import SimpleForm from "@/components/portal/SimpleForm";
import SiteFooter from "@/components/SiteFooter";
import { requireMember } from "@/lib/auth/dal";
import { listStock, soldCounts } from "@/lib/db/snack-stock";
import { getUsersByIds } from "@/lib/db/users";
import { canManageBoard, getEventBySlug, listActiveMembers } from "@/lib/events-data";
import { site } from "@/lib/site";
import { parseMenu } from "@/lib/snacks";

export const metadata = { title: `Run event · ${site.chapter}` };

const input = "w-full rounded-xl border border-ink/10 bg-surface px-3 py-2 text-[15px]";
const card = "mt-6 rounded-3xl bg-surface p-6 ring-1 ring-ink/5";

export default function ManagePage(props: PageProps<"/events/[slug]/manage">) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink/50">Loading…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/events/[slug]/manage">["params"] }) {
  const me = await requireMember();
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();
  if (!canManageBoard(me, event)) redirect("/dashboard");

  const read = parseMenu(event.snackMenu);
  const menu = read === "bad" ? [] : read;
  const [members, people, shelf, sold] = await Promise.all([listActiveMembers(), getUsersByIds(event.coordinatorIds), listStock(), soldCounts(event.id, menu)]);
  const [gifts, signedUp] = await Promise.all([listEventGifts(event.id), listEventRsvps(event.id)]);
  const has = new Set(gifts.map((g) => g.userId));
  const going = signedUp.filter((r) => r.status === "going" && !has.has(r.userId));
  const names = await getUsersByIds([...has, ...going.map((r) => r.userId)]);
  const onShelf = new Map(shelf.map((s) => [s.name, s]));

  return (
    <>
      <PortalHeader user={me} />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <Link href={`/events/${event.slug}`} className="text-sm text-ink/60 hover:text-ink">
          ← {event.title}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Run this event</h1>
        <p className="mt-2 flex gap-4 text-sm text-g-blue">
          <Link href={`/events/${event.slug}/slides`} className="hover:underline">
            Slides and posters →
          </Link>
          <Link href={`/events/${event.slug}/accounts`} className="hover:underline">
            Accounts →
          </Link>
          <Link href={`/events/${event.slug}/lost`} className="hover:underline">
            Lost and found →
          </Link>
        </p>

        <section className={card}>
          <h2 className="text-lg font-semibold">Gift scratch cards</h2>
          <p className="mb-4 mt-1 text-sm text-ink/60">The winner sees a scratch card on the event page. Mark it once they have collected the gift.</p>
          <SimpleForm action={giveGifts.bind(null, event.id)} label="Send scratch card">
            <input name="prize" required maxLength={80} aria-label="Gift" placeholder="Gift, e.g. Club T-shirt" className={input} />
            <select name="to" required defaultValue="random" aria-label="Who gets it" className={input}>
              <option value="random">Random draw from people checked in</option>
              {going.map((r) => (
                <option key={r.userId} value={r.userId}>
                  {names.get(r.userId)?.name ?? "Deleted account"}
                </option>
              ))}
            </select>
            <label className="block text-sm text-ink/70">
              Winners in a random draw
              <input name="count" type="number" min={1} max={50} defaultValue={1} className={input} />
            </label>
          </SimpleForm>
          <ul className="mt-4 divide-y divide-ink/5 text-sm">
            {gifts.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  {names.get(g.userId)?.name ?? "Deleted account"} · {g.prize}
                  <span className="text-ink/50"> · {g.handedAt ? "handed over" : g.scratchedAt ? "scratched, waiting to collect" : "not scratched yet"}</span>
                </span>
                {!g.handedAt && (
                  <ActionButton action={(g.scratchedAt ? handOverGift : takeBackGift).bind(null, event.id, g.userId)} variant="light">
                    {g.scratchedAt ? "Mark handed over" : "Take back"}
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Coordinators</h2>
          <p className="mt-1 text-sm text-ink/60">On the day they hand out snacks and answer help requests.</p>
          <ul className="my-3 divide-y divide-ink/5 text-sm">
            {event.coordinatorIds.map((id) => (
              <li key={id} className="flex items-center justify-between gap-3 py-2">
                <span>{people.get(id)?.name ?? "Deleted account"}</span>
                <ActionButton action={removeCoordinator.bind(null, event.id, id)} variant="light">
                  Remove
                </ActionButton>
              </li>
            ))}
          </ul>
          <SimpleForm action={addCoordinator.bind(null, event.id)} label="Add coordinator">
            <select name="member" required defaultValue="" aria-label="Member" className={input}>
              <option value="" disabled>
                Choose a member
              </option>
              {members.filter((m) => !event.coordinatorIds.includes(m.id)).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </SimpleForm>
        </section>

        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Snacks: {event.snacksOn ? "on sale" : "off"}</h2>
            <ActionButton action={setSnackSales.bind(null, event.id, !event.snacksOn)} variant="light">
              {event.snacksOn ? "Stop selling" : "Start selling"}
            </ActionButton>
          </div>
          <ul className="mt-3 divide-y divide-ink/5">
            {menu.length === 0 && <li className="py-3 text-sm text-ink/50">No snacks on this event yet.</li>}
            {menu.map((s) => (
              <li key={s.name} className="py-4">
                <p className="mb-2 text-sm">
                  <span className="font-medium">
                    {s.name} · ₹{s.price}
                  </span>
                  <span className="text-ink/60">
                    {" "}
                    · {sold.get(s.name)} sold{s.stock === null ? ", no limit" : ` of ${s.stock}`}
                  </span>
                </p>
                {onShelf.has(s.name) ? (
                  <SimpleForm action={moveSnacks.bind(null, event.id)} label="Return to stock">
                    <input type="hidden" name="item" value={s.name} />
                    <input type="hidden" name="back" value="yes" />
                    <input name="amount" type="number" min={1} required aria-label={`How many ${s.name} to return`} placeholder="How many unsold to return" className={input} />
                  </SimpleForm>
                ) : (
                  <SimpleForm action={editSnack.bind(null, event.id, s.name)} label="Save">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-sm text-ink/70">
                        Price (₹)
                        <input name="price" type="number" min={1} required defaultValue={s.price} className={input} />
                      </label>
                      <label className="text-sm text-ink/70">
                        How many (empty = no limit)
                        <input name="stock" type="number" min={0} defaultValue={s.stock ?? ""} className={input} />
                      </label>
                    </div>
                  </SimpleForm>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Take from the club&apos;s stock</h2>
          {shelf.length === 0 ? (
            <p className="mt-2 text-sm text-ink/60">The club has no snacks listed. An admin adds them under Admin → Snacks.</p>
          ) : (
            <>
              <ul className="my-3 text-sm text-ink/70">
                {shelf.map((s) => (
                  <li key={s.name}>
                    {s.name}: {s.qty} left · ₹{s.price}
                  </li>
                ))}
              </ul>
              <SimpleForm action={moveSnacks.bind(null, event.id)} label="Add to this event">
                <div className="grid grid-cols-[1fr_8rem] gap-3">
                  <select name="item" aria-label="Snack" className={input}>
                    {shelf.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input name="amount" type="number" min={1} required aria-label="How many" placeholder="How many" className={input} />
                </div>
              </SimpleForm>
            </>
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
