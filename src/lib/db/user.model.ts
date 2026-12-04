import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

// Keep this file free of Next-only imports: scripts/create-admin.ts imports it with plain Node.

export const ROLES = ["member", "admin"] as const;
export const STATUSES = ["active", "removed"] as const;

const socialSchema = new Schema(
  {
    github: { type: String, trim: true, maxlength: 200, default: "" },
    linkedin: { type: String, trim: true, maxlength: 200, default: "" },
    website: { type: String, trim: true, maxlength: 200, default: "" },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },

    role: { type: String, enum: ROLES, default: "member", index: true },
    status: { type: String, enum: STATUSES, default: "active", index: true },

    // Set by admins only
    designation: { type: String, trim: true, maxlength: 60, default: "Member" }, // e.g. Lead, Web Lead
    team: { type: String, trim: true, maxlength: 60, default: "" }, // e.g. Web, Android, Design
    order: { type: Number, default: 100 }, // lower shows first on the team page
    showOnTeamPage: { type: Boolean, default: true },

    // Set by the member
    bio: { type: String, trim: true, maxlength: 400, default: "" },
    phone: { type: String, trim: true, maxlength: 20, default: "" },
    branch: { type: String, trim: true, maxlength: 80, default: "" },
    year: { type: String, trim: true, maxlength: 20, default: "" },
    skills: { type: [String], default: [] },
    avatarUrl: { type: String, trim: true, maxlength: 500, default: "" },
    social: { type: socialSchema, default: () => ({}) },

    // Security
    mustChangePassword: { type: Boolean, default: true },
    passwordChangedAt: { type: Date, default: null },
    sessionVersion: { type: Number, default: 0 }, // bump to sign the user out everywhere
    failedLoginCount: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ status: 1, showOnTeamPage: 1, order: 1, name: 1 });

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId };
export type Role = (typeof ROLES)[number];

export const User: Model<InferSchemaType<typeof userSchema>> =
  (mongoose.models.User as Model<InferSchemaType<typeof userSchema>>) ||
  mongoose.model("User", userSchema);
