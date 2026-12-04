import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const EVENT_KINDS = ["Workshop", "Study Jam", "Hackathon", "Talk", "Meetup", "Other"] as const;
export const EVENT_STATUSES = ["draft", "published", "cancelled"] as const;

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 140 },
    kind: { type: String, enum: EVENT_KINDS, default: "Workshop" },
    status: { type: String, enum: EVENT_STATUSES, default: "draft" }, // draft = only the team sees it
    summary: { type: String, trim: true, maxlength: 200, default: "" },
    description: { type: String, trim: true, maxlength: 5000, default: "" },
    venue: { type: String, trim: true, maxlength: 120, default: "" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, default: null },
    posterUrl: { type: String, trim: true, maxlength: 500, default: "" },
    registrationUrl: { type: String, trim: true, maxlength: 500, default: "" },
    lead: { type: Schema.Types.ObjectId, ref: "User", default: null }, // can run the task board
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

eventSchema.index({ slug: 1 }, { unique: true });
eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ lead: 1 });

export const Event: Model<InferSchemaType<typeof eventSchema>> =
  (mongoose.models.Event as Model<InferSchemaType<typeof eventSchema>>) || mongoose.model("Event", eventSchema);
