import type { Types } from "mongoose";
import type { Role } from "@/lib/db/user.model";

// Suggestions shown in the admin forms. Admins can still type anything.
export const DESIGNATIONS = [
  "Organizer",
  "Co-Organizer",
  "Lead",
  "Co-Lead",
  "Core Team",
  "Volunteer",
  "Member",
];

export const TEAMS = ["Web", "Android", "Cloud", "AI / ML", "Design", "Content", "Marketing", "Events", "Operations"];

// The safe shape that leaves the server: no hash, no lockout counters.
export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "removed";
  designation: string;
  team: string;
  order: number;
  showOnTeamPage: boolean;
  bio: string;
  phone: string;
  branch: string;
  year: string;
  skills: string[];
  avatarUrl: string;
  social: { github: string; linkedin: string; website: string };
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
};

type Lean = {
  _id: Types.ObjectId;
  name: string;
  email: string;
  role?: string | null;
  status?: string | null;
  designation?: string | null;
  team?: string | null;
  order?: number | null;
  showOnTeamPage?: boolean | null;
  bio?: string | null;
  phone?: string | null;
  branch?: string | null;
  year?: string | null;
  skills?: string[] | null;
  avatarUrl?: string | null;
  social?: { github?: string | null; linkedin?: string | null; website?: string | null } | null;
  mustChangePassword?: boolean | null;
  lastLoginAt?: Date | null;
  createdAt?: Date | null;
};

export function toMember(d: Lean): Member {
  return {
    id: String(d._id),
    name: d.name,
    email: d.email,
    role: d.role === "admin" ? "admin" : "member",
    status: d.status === "removed" ? "removed" : "active",
    designation: d.designation ?? "Member",
    team: d.team ?? "",
    order: d.order ?? 100,
    showOnTeamPage: d.showOnTeamPage ?? true,
    bio: d.bio ?? "",
    phone: d.phone ?? "",
    branch: d.branch ?? "",
    year: d.year ?? "",
    skills: d.skills ?? [],
    avatarUrl: d.avatarUrl ?? "",
    social: {
      github: d.social?.github ?? "",
      linkedin: d.social?.linkedin ?? "",
      website: d.social?.website ?? "",
    },
    mustChangePassword: Boolean(d.mustChangePassword),
    lastLoginAt: d.lastLoginAt ? d.lastLoginAt.toISOString() : null,
    createdAt: d.createdAt ? d.createdAt.toISOString() : null,
  };
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
