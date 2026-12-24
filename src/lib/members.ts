import type { Role, UserRecord } from "@/lib/db/users";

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
  rollNumber: string;
  year: string;
  skills: string[];
  avatarUrl: string;
  social: { github: string; linkedin: string; website: string };
  mustChangePassword: boolean;
  hasPassword: boolean;
  google: boolean;
  lastLoginAt: string | null;
  createdAt: string | null;
};

export function toMember(u: UserRecord): Member {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    designation: u.designation,
    team: u.team,
    order: u.order,
    showOnTeamPage: u.showOnTeamPage,
    bio: u.bio,
    phone: u.phone,
    branch: u.branch,
    rollNumber: u.rollNumber ?? "",
    year: u.year,
    skills: u.skills,
    avatarUrl: u.avatarUrl,
    social: u.social,
    mustChangePassword: u.mustChangePassword,
    hasPassword: u.hasPassword,
    google: Boolean(u.firebaseUid),
    lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
    createdAt: u.createdAt?.toISOString() ?? null,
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
