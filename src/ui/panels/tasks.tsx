"use client";
// The Tasks panel (PLAN §2.3): the whole to-do list in its own sheet. What this focus is for
// on top (the same line as the timer bar's intention), the queue of what comes next (add,
// reorder, bring one up to now, remove), and what got done today. Everything stays editable
// while a focus runs. A task added while this focus is blank becomes this focus at once.
import { useState } from "react";
import { ArrowUpToLine, Check, ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { today as todayOf } from "@/core/day-log";
import { MAX_QUEUE, emptyDays } from "@/core/schema";
import { addQueued, finishTask, moveQueued, pickQueued, removeQueued, setIntention, useDays, useQueue, useSession } from "@/store/nook";

const iconBtn =
  "grid size-9 shrink-0 place-items-center rounded-full text-sheet-muted transition-[background-color,color,scale] duration-150 ease-[var(--ease-out)] hover:bg-ink/8 hover:text-sheet-ink active:scale-[0.92] active:bg-ink/14 disabled:pointer-events-none disabled:opacity-30";

export function TasksPanel() {
  const session = useSession();
  const queue = useQueue() ?? [];
  const days = useDays() ?? emptyDays();
  const [now] = useState(() => Date.now());
  const [draft, setDraft] = useState("");
  if (!session) return null;
  const hasText = session.intention.trim() !== "";
  const full = queue.length >= MAX_QUEUE;
  const done = todayOf(days, now).done;

  return (
    <div className="grid gap-5 sm:grid-cols-2 sm:items-start sm:gap-6">
      <div className="grid gap-5">
        <section aria-labelledby="tasks-now" className="grid gap-2.5">
          <Heading id="tasks-now">This focus</Heading>
          <div className="flex items-center gap-2.5 rounded-2xl border border-sheet-line bg-white/55 py-1.5 pr-2 pl-2 transition-colors duration-150 focus-within:border-ink hover:border-ink/40">
            <button
              type="button"
              onClick={finishTask}
              disabled={!hasText}
              aria-label="Mark this task done"
              title="Mark this task done"
              className="grid size-9 shrink-0 place-items-center rounded-full border-[1.5px] border-ink/35 text-ink transition-[background-color,border-color,color,scale] duration-150 ease-[var(--ease-out)] hover:border-ink hover:bg-ink hover:text-sheet active:scale-[0.92] disabled:pointer-events-none disabled:opacity-35"
            >
              <Check aria-hidden="true" className="size-4" strokeWidth={2.6} />
            </button>
            <input
              value={session.intention}
              onChange={(e) => setIntention(e.target.value)}
              aria-label="Focus task"
              placeholder="Focus task…"
              maxLength={200}
              autoComplete="off"
              enterKeyHint="done"
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              className="h-9 min-w-0 flex-1 bg-transparent text-panel-body text-sheet-ink outline-none placeholder:text-sheet-muted/80 focus-visible:outline-none"
            />
          </div>
          <p className="m-0 min-h-[1.25rem] text-panel-note leading-snug text-sheet-muted" aria-live="polite">
            One thing, small enough to finish in this focus.
          </p>
        </section>

        <section aria-labelledby="tasks-done" className="grid gap-2.5">
          <Heading id="tasks-done">Done today</Heading>
          {done.length === 0 ? (
            <p className="m-0 text-panel-body leading-relaxed text-sheet-muted">Tasks you finish today land here.</p>
          ) : (
            <ul className="m-0 grid list-none gap-1.5 p-0" aria-label="Done today">
              {done.map((task, i) => (
                <li key={`${i}-${task}`} className="flex min-w-0 items-center gap-2.5 text-panel-body">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-sheet">
                    <Check aria-hidden="true" className="size-3" strokeWidth={3} />
                  </span>
                  <span className="truncate text-sheet-muted line-through decoration-sheet-muted/50" title={task}>
                    {task}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="tasks-next" className="grid gap-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <Heading id="tasks-next">Up next</Heading>
          <span className="text-panel-note text-sheet-muted tabular-nums" aria-hidden="true">
            {queue.length} of {MAX_QUEUE}
          </span>
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addQueued(draft);
            setDraft("");
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={full}
            placeholder={full ? "The list is full" : "Add a task"}
            aria-label="Add a task"
            maxLength={200}
            autoComplete="off"
            className="h-10 min-w-0 flex-1 rounded-xl border border-sheet-line bg-white/55 px-3 text-panel-body text-sheet-ink outline-none transition-colors duration-150 placeholder:text-sheet-muted/80 hover:border-ink/40 hover:bg-white/75 focus-visible:border-ink focus-visible:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!draft.trim() || full}
            aria-label="Add"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-ink text-paper transition-[scale,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.94] disabled:opacity-35"
          >
            <Plus aria-hidden="true" className="size-5" />
          </button>
        </form>
        {queue.length === 0 ? (
          <p className="m-0 rounded-2xl border border-dashed border-sheet-line px-4 py-4 text-panel-body leading-relaxed text-sheet-muted" data-tasks="empty">
            {hasText ? "Nothing queued. Add what comes after this focus." : "Add a task and it becomes this focus."}
          </p>
        ) : (
          <ol className="m-0 grid list-none gap-1 p-0" aria-label="Up next">
            {queue.map((task, i) => (
              <li key={task} data-tasks="item" className="flex min-h-11 items-center gap-0.5 rounded-xl py-0.5 pr-0.5 pl-3 transition-colors duration-150 hover:bg-ink/5 has-[[data-tasks=pick]:active]:bg-ink/10">
                {/* the row itself brings the task up to this focus, as does its arrow */}
                <button
                  type="button"
                  data-tasks="pick"
                  onClick={() => pickQueued(i)}
                  title={`Work on “${task}” now`}
                  className="mr-2 min-h-10 min-w-0 flex-1 truncate rounded-lg text-left text-panel-body text-sheet-ink outline-none focus-visible:underline"
                >
                  {task}
                </button>
                <button type="button" onClick={() => pickQueued(i)} aria-label={`Work on “${task}” now`} title="Work on this now" className={iconBtn}>
                  <ArrowUpToLine aria-hidden="true" className="size-[17px]" />
                </button>
                <button type="button" onClick={() => moveQueued(i, -1)} disabled={i === 0} aria-label={`Move “${task}” up`} title="Move up" className={iconBtn}>
                  <ChevronUp aria-hidden="true" className="size-[17px]" />
                </button>
                <button type="button" onClick={() => moveQueued(i, 1)} disabled={i === queue.length - 1} aria-label={`Move “${task}” down`} title="Move down" className={iconBtn}>
                  <ChevronDown aria-hidden="true" className="size-[17px]" />
                </button>
                <button type="button" onClick={() => removeQueued(i)} aria-label={`Remove “${task}”`} title="Remove" className={iconBtn}>
                  <X aria-hidden="true" className="size-[17px]" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function Heading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="m-0 text-panel-section font-bold tracking-widest text-sheet-muted uppercase">
      {children}
    </h3>
  );
}
