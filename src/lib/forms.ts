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
  const name = (err as { name?: string })?.name;
  if (name === "DatabaseNotConfiguredError") return { error: "The database is not connected yet. See .env.example." };
  if (name === "EmailTakenError") {
    return {
      error: "An account with that email already exists. If they signed up with Google, find them under Sign-ups.",
      fieldErrors: { email: "Already in use" },
    };
  }
  if (name === "LastAdminError") return { error: "The club needs at least one admin." };
  console.error("[action]", err);
  globalThis.clubReport?.("a form", err);
  return { error: "Something went wrong talking to the database. Please try again." };
}

export const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https?:\/\/[^\s]+$/i.test(v), "Must start with http:// or https://");

// Either a link, or a photo uploaded here.
const photoUrl = z.union([z.string().regex(/^\/api\/avatar\/[A-Za-z0-9]{20}\?v=\d+$/), optionalUrl], "Must start with http:// or https://");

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
  rollNumber: z.string().trim().toUpperCase().max(30),
  year: z.string().trim().max(20),
  skills: z
    .string()
    .trim()
    .max(400)
    .transform((v) =>
      Array.from(new Set(v.split(",").map((s) => s.trim()).filter(Boolean))).slice(0, 15).map((s) => s.slice(0, 30))
    ),
  avatarUrl: photoUrl,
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
