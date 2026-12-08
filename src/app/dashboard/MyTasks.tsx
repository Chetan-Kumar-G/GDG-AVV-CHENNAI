"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { setTaskStatus } from "@/app/actions/events";
import { isOverdue, type TaskWithEvent } from "@/lib/events";
import { formatDate } from "@/lib/time";

export default function MyTasks({ tasks }: { tasks: TaskWithEvent[] }) {
  if (tasks.length === 0) return <p className="py-6 text-center text-sm text-ink/50">No open tasks. Nice.</p>;
  return (
    <ul className="divide-y divide-ink/5">
      {tasks.map((t) => (
        <Row key={t.id} task={t} />
      ))}
    </ul>
  );
}

function Row({ task }: { task: TaskWithEvent }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const overdue = isOverdue(task);
  const next = task.status === "todo" ? { to: "doing", label: "Start" } : { to: "done", label: "Mark done" };

  return (
    <li className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-center ${pending ? "opacity-50" : ""}`}>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{task.title}</p>
        <p className="text-xs text-ink/60">
          <Link href={`/events/${task.event.slug}/board`} className="text-g-blue hover:underline">
            {task.event.title}
          </Link>
          {" · "}
          {task.status === "doing" ? "In progress" : "To do"}
          {task.dueAt && (
            <span className={overdue ? "font-medium text-g-red" : ""} suppressHydrationWarning>
              {" · "}
              {overdue ? "Overdue, was due " : "Due "}
              {formatDate(task.dueAt, { day: "numeric", month: "short" })}
            </span>
          )}
        </p>
        {error && <p className="text-xs text-g-red">{error}</p>}
      </div>
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await setTaskStatus(task.id, next.to);
            setError(r.error ?? "");
          })
        }
        className="self-start rounded-full bg-ink px-4 py-1.5 text-xs font-medium text-surface sm:self-center"
      >
        {next.label}
      </button>
    </li>
  );
}
