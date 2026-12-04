import { z } from "zod";
import { unstable_rethrow } from "next/navigation";

export type FormState = {
  ok?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  tempPassword?: { email: string; password: string };
};

export function fromZod(err: z.ZodError): FormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: "Please fix the highlighted fields.", fieldErrors };
}

export function dbErrorState(err: unknown): FormState {
  unstable_rethrow(err); // let redirect() and notFound() through
  const e = err as { name?: string; code?: number; message?: string };
  if (e?.name === "DatabaseNotConfiguredError") return { error: "The database is not connected yet. Set MONGODB_URI." };
  if (e?.code === 11000 && /email/.test(e.message ?? "")) {
    return { error: "A member with that email already exists.", fieldErrors: { email: "Already in use" } };
  }
  if (e?.code === 11000) return { error: "That already exists. Please try again." };
  console.error("[action]", err);
  return { error: "Something went wrong talking to the database. Please try again." };
}

export const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Must start with http:// or https://");

export const emailField = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")).pipe(z.string().max(254));

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Too short").max(80),
  bio: z.string().trim().max(400, "Keep it under 400 characters"),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => v === "" || /^[+\d][\d\s-]{6,19}$/.test(v), "Enter a valid phone number"),
  branch: z.string().trim().max(80),
  year: z.string().trim().max(20),
  skills: z
    .string()
    .trim()
    .max(400)
    .transform((v) =>
      Array.from(new Set(v.split(",").map((s) => s.trim()).filter(Boolean))).slice(0, 15).map((s) => s.slice(0, 30))
    ),
  avatarUrl: optionalUrl,
  github: optionalUrl,
  linkedin: optionalUrl,
  website: optionalUrl,
});

export const memberAdminSchema = z.object({
  name: z.string().trim().min(2, "Too short").max(80),
  email: emailField,
  designation: z.string().trim().min(1, "Required").max(60),
  team: z.string().trim().max(60),
  role: z.enum(["member", "admin"]),
  order: z.coerce.number().int().min(0).max(9999).default(100),
  showOnTeamPage: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export function formObject(fd: FormData) {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v;
  return o;
}
