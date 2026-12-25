// Who gets the next help request. Pure, so it can be tested.

export type Rep = { id: string; name: string };

/** The representative with the fewest people waiting on them, never the person asking. */
export function pickRep(reps: Rep[], open: { mentorId: string; status: string }[], asker: string) {
  const load = (id: string) => open.filter((h) => h.status === "claimed" && h.mentorId === id).length;
  return reps.filter((r) => r.id !== asker).sort((a, b) => load(a.id) - load(b.id))[0] ?? null;
}

export const SOS = { wifi: "Wi-Fi isn't working", tech: "Tech problem", other: "Needs help" } as const;
export type SosKind = keyof typeof SOS;
