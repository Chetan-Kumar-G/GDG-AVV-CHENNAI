import { asUser } from "@/lib/acting";
import { ACTIONS } from "@/lib/cli-actions";
import { cliOpen, cliUser, reply } from "@/lib/cli-auth";
import { rateLimit } from "@/lib/rate-limit";

const MAX_BODY = 8_000;
const plain = (v: unknown) => ["string", "number", "boolean"].includes(typeof v);

export async function POST(req: Request) {
  if (!(await cliOpen())) return reply({ error: "The terminal app is switched off." }, 404);
  const who = await cliUser(req);
  if (!who) return reply({ error: "Signed out. Run: gdg login" }, 401);
  if (!who.write) return reply({ error: "This terminal can only look. Run gdg login again to let it make changes." }, 403);
  if (!(await rateLimit("cli-do", who.user.id, 40, 60))) return reply({ error: "Too many changes. Wait a minute." }, 429);

  const text = await req.text();
  let body: { action?: unknown; args?: unknown; fields?: unknown };
  try {
    body = text.length > MAX_BODY ? {} : JSON.parse(text);
  } catch {
    body = {};
  }
  const name = String(body.action ?? "");
  const run = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : undefined;
  const args = Array.isArray(body.args) ? body.args : [];
  if (!run || args.length > 4 || !args.every(plain)) return reply({ error: "This version of the website can't do that." }, 400);
  const form = new FormData();
  for (const [key, value] of Object.entries((body.fields ?? {}) as Record<string, unknown>).slice(0, 60)) {
    if (typeof value === "string") form.set(key, value);
  }
  try {
    const result = await asUser(who.user, () => run(args as (string | number | boolean)[], form));
    const fields = Object.values(result.fieldErrors ?? {}).flat().filter(Boolean);
    return reply({ ok: result.ok || (result.error ? undefined : "Done."), error: [result.error, ...fields].filter(Boolean).join(" · ") || undefined });
  } catch (err) {
    // The website's own checks send people to another page when they aren't allowed.
    if (String((err as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) return reply({ error: "Your account can't do that." }, 403);
    throw err;
  }
}
