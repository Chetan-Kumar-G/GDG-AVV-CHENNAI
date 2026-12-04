import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const TASK_STATUSES = ["todo", "doing", "done"] as const;

const taskSchema = new Schema(
  {
    event: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    notes: { type: String, trim: true, maxlength: 1000, default: "" },
    assignee: { type: Schema.Types.ObjectId, ref: "User", default: null },
    status: { type: String, enum: TASK_STATUSES, default: "todo" },
    dueAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

taskSchema.index({ event: 1, status: 1, dueAt: 1 });
taskSchema.index({ assignee: 1, status: 1, dueAt: 1 });

export const Task: Model<InferSchemaType<typeof taskSchema>> =
  (mongoose.models.Task as Model<InferSchemaType<typeof taskSchema>>) || mongoose.model("Task", taskSchema);
