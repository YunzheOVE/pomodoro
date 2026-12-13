"use client";
// The Day panel (owned by day-panel, PLAN §2.3, M7): today's focus as a strip of cards and the
// finished tasks, the compact week, and the note to tomorrow. Numbers come from core/day-log.ts;
// past days show only as bars and never open.
import { useState } from "react";
import { Check } from "lucide-react";
import { today as todayOf, week as weekOf, type DayCard } from "@/core/day-log";
import { DEFAULT_NOTE, dayKey, emptyDays } from "@/core/schema";
import { useDays } from "@/store/nook";
import { useNote, writeNote } from "@/store/note";
import { OUTCOME_LABEL, barHeights, formatMinutes, longDate, noteDraft, outcomeKey, streakText, syncDraft, weekdayOf } from "./day-format";

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

export function DayPanel() {
  const days = useDays() ?? emptyDays();
  const [now] = useState(() => Date.now()); // the panel mounts on open; that moment is "today"
  const t = todayOf(days, now);
  const w = weekOf(days, now);
  return (
    <div className="grid gap-5 sm:grid-cols-2 sm:items-start sm:gap-6">
      <section aria-labelledby="day-today" className="grid gap-2.5">
        <Heading id="day-today">Today</Heading>
        <p className="m-0 flex items-baseline gap-2" data-day="total">
          <span className="font-display text-[30px] leading-none font-bold tabular-nums">{formatMinutes(t.minutes)}</span>
          <span className="text-panel-body text-sheet-muted">
            focused · {t.sessions} {t.sessions === 1 ? "session" : "sessions"}
          </span>
        </p>
        {t.cards.length === 0 ? (
          <p className="m-0 rounded-2xl border border-dashed border-sheet-line px-4 py-4 text-panel-body leading-relaxed text-sheet-muted" data-day="empty">
            No sessions yet today. Your first one will show up here.
          </p>
        ) : (
          <ol className="m-0 grid list-none gap-1.5 p-0" aria-label="Today's sessions">
            {t.cards.map((c) => (
              <SessionCard key={c.id} card={c} />
            ))}
          </ol>
        )}
        {t.detailsFrom && (
          <p className="m-0 text-panel-note text-sheet-muted" data-day="details-from">
            Details start from {longDate(t.detailsFrom)}.
          </p>
        )}
        {t.done.length > 0 && (
          <div className="grid gap-1.5 pt-1">
            <h4 className="m-0 text-panel-control font-bold">Finished</h4>
            <ul className="m-0 grid list-none gap-1 p-0" aria-label="Finished today">
              {t.done.map((task, i) => (
                <li key={`${i}-${task}`} className="flex min-w-0 items-center gap-2 text-panel-body">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-sheet">
                    <Check aria-hidden="true" className="size-3" strokeWidth={3} />
                  </span>
                  <span className="truncate">{task}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="grid gap-4 border-t border-sheet-line pt-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
        <section aria-labelledby="day-week" className="grid gap-2.5">
          <Heading id="day-week">This week</Heading>
          <WeekBars bars={w.bars} todayKey={dayKey(now)} />
          <p className="m-0 text-panel-control text-sheet-muted">
            {streakText(w.streak)} · {w.tasksDone} {w.tasksDone === 1 ? "task" : "tasks"} finished
          </p>
        </section>

        <Divider />

        <NoteField now={now} />
      </div>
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

const Divider = () => <hr className="m-0 h-0 border-0 border-t border-sheet-line" />;

function SessionCard({ card }: { card: DayCard }) {
  const o = outcomeKey(card.outcome);
  const time = timeFmt.format(card.start);
  const intention = card.intention.trim();
  return (
    <li
      data-day="card"
      className="grid grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-sheet-line bg-white/45 px-3 py-2.5"
    >
      <span className="text-panel-control text-sheet-muted tabular-nums" title={card.estimated ? "Start time is approximate" : undefined}>
        {card.estimated ? `~${time}` : time}
      </span>
      <span className="grid min-w-0">
        <span className={`truncate text-panel-body ${intention ? "" : "text-sheet-muted italic"}`}>{intention || "no intention"}</span>
        <span className="flex items-center gap-1.5 text-panel-note text-sheet-muted" data-outcome={o}>
          <OutcomeMark outcome={o} />
          {OUTCOME_LABEL[o]}
        </span>
      </span>
      <span className="text-panel-control font-bold tabular-nums">{formatMinutes(card.minutes)}</span>
    </li>
  );
}

/** Carved-ink marks: a full disc for done, half for partly, a ring for not yet, a dash for no answer. */
function OutcomeMark({ outcome }: { outcome: keyof typeof OUTCOME_LABEL }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3 shrink-0 text-ink">
      {outcome === "none" ? (
        <path d="M2.5 6h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="6" cy="6" r="4.6" fill={outcome === "done" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" />
          {outcome === "part" && <path d="M6 1.4a4.6 4.6 0 0 1 0 9.2z" fill="currentColor" />}
        </>
      )}
    </svg>
  );
}

function WeekBars({ bars, todayKey }: { bars: { day: string; minutes: number }[]; todayKey: string }) {
  const h = barHeights(bars);
  return (
    <ol className="m-0 grid h-20 list-none grid-cols-7 items-end gap-2 p-0" aria-label="Focus over the last seven days" data-day="week">
      {bars.map((b, i) => {
        const isToday = b.day === todayKey;
        const name = weekdayOf(b.day);
        return (
          <li key={b.day} className="grid h-full grid-rows-[1fr_auto] gap-1.5" title={`${name}: ${formatMinutes(b.minutes)}`}>
            <span className="flex items-end">
              <span
                className={`block w-full rounded-t-[4px] rounded-b-[2px] transition-[height] duration-300 ease-[var(--ease-out)] ${isToday ? "bg-rust" : "bg-ink"}`}
                style={{ height: `max(3px, ${h[i] * 100}%)`, opacity: b.minutes ? 1 : 0.25 }}
              />
            </span>
              <span className={`text-center text-panel-section ${isToday ? "font-bold text-rust-dark" : "text-sheet-muted"}`} aria-hidden="true">
              {name[0]}
            </span>
            <span className="sr-only">
              {isToday ? "Today" : name}: {formatMinutes(b.minutes)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function NoteField({ now }: { now: number }) {
  const note = useNote() ?? DEFAULT_NOTE;
  const stored = noteDraft(note, now);
  const [field, setField] = useState({ draft: stored, seen: stored });
  // a note written in another tab replaces an untouched field before the next keystroke here
  if (stored !== field.seen) setField(syncDraft(field.draft, field.seen, stored));
  const draft = field.draft;
  return (
    <section aria-labelledby="day-note" className="grid gap-2">
      <Heading id="day-note">Note to tomorrow</Heading>
      <textarea
        id="day-note-field"
        aria-labelledby="day-note"
        value={draft}
        onChange={(e) => {
          setField((f) => ({ ...f, draft: e.target.value }));
          writeNote(e.target.value, Date.now());
        }}
        maxLength={280}
        rows={2}
        placeholder="Where to pick up, what to start with…"
        className="w-full resize-none rounded-xl border border-sheet-line bg-white/55 px-3 py-2.5 text-panel-body leading-relaxed text-sheet-ink outline-none transition-colors duration-150 placeholder:text-sheet-muted/80 hover:border-ink/40 hover:bg-white/75 focus-visible:border-ink focus-visible:outline-none"
      />
      <p className="m-0 min-h-[1.25rem] text-panel-note text-sheet-muted" aria-live="polite">
        {draft.trim() ? "It will greet you the next day you open Nook." : ""}
      </p>
    </section>
  );
}
