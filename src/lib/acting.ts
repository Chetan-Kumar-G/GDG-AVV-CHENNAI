// The terminal app runs the website's own actions, so both follow the same rules. A terminal
// request has no sign-in cookie, so this says who it is acting for.
import { AsyncLocalStorage } from "node:async_hooks";
import { refresh } from "next/cache";
import type { Member } from "./members.ts";

const store = new AsyncLocalStorage<Member>();

export const actingUser = () => store.getStore() ?? null;
export const asUser = <T>(user: Member, run: () => Promise<T>) => store.run(user, run);

/** Refreshes the page after an action. A terminal has no page, and Next throws if asked. */
export function reload() {
  if (!store.getStore()) refresh();
}
