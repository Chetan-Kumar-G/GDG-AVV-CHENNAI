import type { Commute } from "@/lib/dayplan";

const input = "mt-1 w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]";

/** How someone gets home, for events where that matters. */
export default function CommuteFields({ dayPlan, commute }: { dayPlan: string; commute?: Commute }) {
  return (
    <fieldset className="space-y-3 rounded-2xl p-4 ring-1 ring-ink/10">
      <legend className="px-1 text-sm font-semibold">Getting home</legend>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="commute" value="day" required defaultChecked={commute?.kind === "day"} /> Day scholar
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="commute" value="hostel" required defaultChecked={commute?.kind === "hostel"} /> Hosteller
        </label>
      </div>
      <p className="text-xs text-ink/50">Day scholars only:</p>
      <label className="block text-sm font-medium text-ink/80">
        Bus route (optional)
        <input name="busRoute" maxLength={60} defaultValue={commute?.route} className={input} />
      </label>
      <label className="block text-sm font-medium text-ink/80">
        Time you must leave (optional)
        <input name="leaveAt" type="time" defaultValue={commute?.leaveAt} className={input} />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="share" defaultChecked={commute?.share} className="mt-1" /> Show my name to others on my bus route for this event, and show me theirs
      </label>
      {dayPlan === "hostel" && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="needsRoom" defaultChecked={commute?.room} /> I need a hostel room
        </label>
      )}
    </fieldset>
  );
}
