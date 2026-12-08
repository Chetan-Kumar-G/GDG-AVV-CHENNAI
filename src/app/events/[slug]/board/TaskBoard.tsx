"use client";

import { useActionState, useState, useTransition } from "react";
import { createTask, deleteTask, setTaskStatus, updateTask } from "@/app/actions/events";
import Avatar from "@/components/portal/Avatar";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/portal/ui";
import { isOverdue, TASK_COLUMNS, type Person, type Task, type TaskStatus } from "@/lib/events";
import { formatDate, toDateInput } from "@/lib/time";

type Props = { eventId: string; tasks: Task[]; members: Person[]; canManage: boolean; meId: string };

export default function TaskBoard({ eventId, tasks, members, canManage, meId }: Props) {
  const [mineOnly, setMineOnly] = useState(false);
  const visible = mineOnly ? tasks.filter((t) => t.assignee?.id === meId) : tasks;

  return (
    <div className="mt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} className="size-4 accent-[#4285F4]" />
          Only my tasks
        </label>
        {!canManage && <p className="text-xs text-ink/50">You can move tasks assigned to you. The event lead and admins manage the rest.</p>}
      </div>

      {canManage && <AddTask eventId={eventId} members={members} />}

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {TASK_COLUMNS.map((col) => {
          const items = visible.filter((t) => t.status === col.status);
          return (
            <section key={col.status} className="rounded-3xl bg-ink/[0.03] p-3">
              <h2 className="flex items-center gap-2 px-2 py-1 text-sm font-semibold">
                <span className="size-2 rounded-full" style={{ background: col.color }} />
                {col.label}
                <span className="font-normal text-ink/50">{items.length}</span>
              </h2>
              <ul className="mt-2 space-y-2">
                {items.length === 0 && <li className="px-2 py-6 text-center text-xs text-ink/40">Nothing here</li>}
                {items.map((t) => (
                  <TaskCard key={t.id} task={t} members={members} canManage={canManage} canMove={canManage || t.assignee?.id === meId} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function AssigneeSelect({ members, defaultValue, error }: { members: Person[]; defaultValue?: string; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink/80">Assign to</span>
      <select
        name="assignee"
        defaultValue={defaultValue ?? ""}
        aria-invalid={Boolean(error)}
        className="w-full rounded-xl border border-ink/10 bg-surface px-3.5 py-2.5 text-[15px]"
      >
        <option value="">Unassigned</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      {error && <span className="mt-1 block text-xs text-g-red">{error}</span>}
    </label>
  );
}

function AddTask({ eventId, members }: { eventId: string; members: Person[] }) {
  const [state, action] = useActionState(createTask.bind(null, eventId), {});
  const e = state.fieldErrors ?? {};
  return (
    <details className="group rounded-3xl bg-surface p-5 ring-1 ring-ink/5" open>
      <summary className="cursor-pointer list-none text-sm font-semibold">+ Add a task</summary>
      <form action={action} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Task" name="title" required placeholder="e.g. Book the auditorium" error={e.title} />
          <AssigneeSelect members={members} error={e.assignee} />
          <Field label="Due date" name="dueAt" type="date" error={e.dueAt} />
        </div>
        <TextArea label="Notes (optional)" name="notes" rows={2} maxLength={1000} error={e.notes} />
        <FormMessage state={state} />
        <SubmitButton pending="Adding…">Add task</SubmitButton>
      </form>
    </details>
  );
}

const MOVES: Record<TaskStatus, { to: TaskStatus; label: string }[]> = {
  todo: [{ to: "doing", label: "Start →" }],
  doing: [
    { to: "todo", label: "← Back" },
    { to: "done", label: "Done ✓" },
  ],
  done: [{ to: "doing", label: "↺ Reopen" }],
};

function TaskCard({ task, members, canManage, canMove }: { task: Task; members: Person[]; canManage: boolean; canMove: boolean }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const overdue = isOverdue(task);

  const run = (fn: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      setError("");
      const r = await fn();
      if (r.error) setError(r.error);
    });

  if (editing) return <EditTask task={task} members={members} onClose={() => setEditing(false)} />;

  return (
    <li className={`rounded-2xl bg-surface p-4 ring-1 ring-ink/5 transition ${pending ? "opacity-50" : ""}`}>
      <p className={`font-medium ${task.status === "done" ? "text-ink/50 line-through" : ""}`}>{task.title}</p>
      {task.notes && <p className="mt-1 whitespace-pre-line text-sm text-ink/60">{task.notes}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/60">
        {task.assignee ? (
          <span className="flex items-center gap-1.5">
            <Avatar name={task.assignee.name} url={task.assignee.avatarUrl} size={20} />
            {task.assignee.name}
            {task.assignee.removed && <span className="text-g-red">(removed)</span>}
          </span>
        ) : (
          <span className="italic">Unassigned</span>
        )}
        {task.dueAt && (
          <span className={overdue ? "font-medium text-g-red" : ""} suppressHydrationWarning>
            {overdue ? "Overdue · " : "Due "}
            {formatDate(task.dueAt, { day: "numeric", month: "short" })}
          </span>
        )}
      </div>
      {(canMove || canManage) && (
        <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {canMove &&
            MOVES[task.status].map((m) => (
              <button
                key={m.to}
                disabled={pending}
                onClick={() => run(() => setTaskStatus(task.id, m.to))}
                className="rounded-full bg-ink/5 px-3 py-1 font-medium hover:bg-ink/10"
              >
                {m.label}
              </button>
            ))}
          {canManage && (
            <>
              <button onClick={() => setEditing(true)} className="ml-auto rounded-full px-2 py-1 text-ink/60 hover:bg-ink/5">
                Edit
              </button>
              <button
                disabled={pending}
                onClick={() => {
                  if (confirm(`Delete "${task.title}"?`)) run(() => deleteTask(task.id));
                }}
                className="rounded-full px-2 py-1 text-g-red hover:bg-g-red/10"
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-g-red">{error}</p>}
    </li>
  );
}

function EditTask({ task, members, onClose }: { task: Task; members: Person[]; onClose: () => void }) {
  const [state, action] = useActionState(async (prev: Awaited<ReturnType<typeof updateTask>>, fd: FormData) => {
    const r = await updateTask(task.id, prev, fd);
    if (r.ok) onClose();
    return r;
  }, {});
  const e = state.fieldErrors ?? {};
  // A removed member stays selectable so saving doesn't silently unassign them.
  const options = task.assignee && !members.some((m) => m.id === task.assignee!.id) ? [task.assignee, ...members] : members;
  return (
    <li className="rounded-2xl bg-surface p-4 ring-2 ring-g-blue/40">
      <form action={action} className="space-y-3">
        <Field label="Task" name="title" defaultValue={task.title} required error={e.title} />
        <AssigneeSelect members={options} defaultValue={task.assignee?.id} error={e.assignee} />
        <Field label="Due date" name="dueAt" type="date" defaultValue={toDateInput(task.dueAt)} error={e.dueAt} />
        <TextArea label="Notes" name="notes" rows={3} defaultValue={task.notes} maxLength={1000} error={e.notes} />
        <FormMessage state={state} />
        <div className="flex gap-2">
          <SubmitButton pending="Saving…">Save</SubmitButton>
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2 text-sm ring-1 ring-ink/10 hover:bg-ink/5">
            Cancel
          </button>
        </div>
      </form>
    </li>
  );
}
