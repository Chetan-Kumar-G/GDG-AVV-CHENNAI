import { raiseSos, sosPlace, finishHelp } from "@/app/actions/live";
import { SOS, type SosKind } from "@/lib/assign";
import { helpId, getHelp } from "@/lib/db/live";
import ActionButton from "./ActionButton";
import AutoRefresh from "./AutoRefresh";
import SimpleForm from "./SimpleForm";

/** One press sends a representative. No typing needed. */
export default async function HelpButton({ eventId, userId }: { eventId: string; userId: string }) {
  const id = helpId(eventId, `sos-${userId}`);
  const found = await getHelp(id);
  const open = found && found.status !== "done" ? found : null;

  return (
    <section className="mt-6 rounded-3xl bg-g-red/10 p-6">
      {open ? (
        <>
          <AutoRefresh seconds={20} />
          <h2 className="text-lg font-semibold">
            {open.status === "claimed" ? `${open.mentorName || "A representative"} has been assigned to you` : "Help is on the way"}
          </h2>
          <p className="mt-1 text-sm text-ink/70">{open.status === "claimed" ? "Stay where you are." : "An organiser will pick this up."}</p>
          <div className="mt-3">
            <SimpleForm action={sosPlace.bind(null, eventId)} label="Send where I am">
              <input name="place" required maxLength={60} defaultValue={open.place} aria-label="Where you are" placeholder="Where are you? e.g. back row, left side" className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]" />
            </SimpleForm>
          </div>
          <div className="mt-3">
            <ActionButton action={finishHelp.bind(null, eventId, id)} variant="light">
              I&apos;m sorted
            </ActionButton>
          </div>
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold">Need help?</h2>
          <p className="mb-3 mt-1 text-sm text-ink/70">Press one and someone is assigned to you. This needs mobile data if the Wi-Fi is down.</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(SOS) as SosKind[]).map((kind) => (
              <ActionButton key={kind} action={raiseSos.bind(null, eventId, kind)} variant="light">
                {kind === "wifi" ? "No Wi-Fi" : kind === "tech" ? "Tech help" : "Something else"}
              </ActionButton>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
