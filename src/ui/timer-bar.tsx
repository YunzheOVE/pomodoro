"use client";
// The glass timer bar (PLAN §2.1): clock, mode line with round dots and the mode menu,
// −5 / Start / +5, Restart and Skip. Every control has a fixed slot, so nothing moves when
// its content changes; the geometry check measures the data-geo boxes.
import { ChevronDown, Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { MODES, type Mode, type Session, type Settings } from "@/core/schema";
import { MODE_LABELS, formatClock, modeLine, roundDots } from "@/core/shell";
import { adjust, canAdjust, progressAt, remainingAt, restart, setMode, skip } from "@/core/timer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { act, useNow } from "@/store/nook";
import { IntentionLine } from "./intention-line";
import { usePanel } from "./panel-store";
import { useKeyboardLift } from "./use-keyboard-lift";

type Props = { session: Session; settings: Settings; ready: boolean; onToggle: () => void };

export function TimerBar({ session, settings, ready, onToggle }: Props) {
  const running = session.status === "running";
  const label = running ? "Pause" : session.status === "paused" ? "Resume" : "Start";
  const lift = useKeyboardLift();
  const panelOpen = usePanel() !== null;
  return (
    <section
      aria-label="Timer"
      inert={panelOpen}
      data-geo="bar"
      style={{ transform: lift ? `translateY(${-lift}px)` : undefined }}
      className={`glass-deep fixed inset-x-2.5 bottom-2.5 z-20 mx-auto grid max-w-[760px] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2.5 rounded-[20px] px-3.5 py-2.5 transition-opacity duration-200 ease-[var(--ease-out)] sm:inset-x-4 sm:bottom-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:py-3 sm:pl-5 sm:pr-3 ${panelOpen ? "pointer-events-none opacity-0" : ""}`}
    >
      <Progress session={session} />
      <Clock session={session} />
      <div className="grid min-w-0 gap-1">
        <IntentionLine session={session} ready={ready} />
        <ModeMenu session={session} settings={settings} ready={ready} />
      </div>
      <div className="col-span-2 flex items-center justify-between gap-1.5 sm:col-span-1 sm:justify-end" role="group" aria-label="Timer controls">
        <IconButton geo="restart" label="Restart" disabled={!ready || session.status === "idle"} onClick={() => act((t, at) => restart(t, settings, at))}>
          <RotateCcw aria-hidden="true" className="size-[18px]" />
        </IconButton>
        <AdjustButton session={session} delta={-1} ready={ready} />
        <button
          type="button"
          data-geo="primary"
          onClick={onToggle}
          disabled={!ready}
          aria-keyshortcuts="Space"
          className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-rust px-3 text-[15px] font-bold text-rust-ink transition-[background-color,scale] duration-200 [text-shadow:none] hover:bg-[#9c4430] min-[360px]:px-5 active:scale-[0.97] disabled:opacity-60 sm:w-[8.5rem] sm:flex-none"
        >
          {/* the two icons share one cell and cross-fade, so Start → Pause swaps instead of blinking */}
          <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
            <Play data-shown={!running} className={SWAP_ICON} />
            <Pause data-shown={running} className={SWAP_ICON} />
          </span>
          {/* the narrowest phones keep the icon; the label stays for screen readers */}
          <span className="max-[359px]:sr-only">{label}</span>
        </button>
        <AdjustButton session={session} delta={1} ready={ready} />
        <IconButton geo="skip" label="Skip to the next session" disabled={!ready} onClick={() => act((t, at) => skip(t, settings, at))}>
          <SkipForward aria-hidden="true" className="size-[18px]" />
        </IconButton>
      </div>
    </section>
  );
}

const SWAP_ICON =
  "col-start-1 row-start-1 size-4 fill-current transition-[opacity,scale,filter] duration-200 ease-[var(--ease-out)] data-[shown=false]:scale-50 data-[shown=false]:opacity-0 data-[shown=false]:blur-[2px]";

/**
 * Only this text follows the 4 Hz tick. Tabular figures in a fixed box: the clock never reflows.
 * The inner span is keyed on what a jump changes (a new session, its length, idle vs under way),
 * so ±5, Restart, Skip and Start replay a small settle while the plain countdown never does.
 */
function Clock({ session }: { session: Session }) {
  const now = useNow();
  const ms = remainingAt(session, now);
  const jump = `${session.id}|${session.mode}|${session.plannedMs}|${session.status === "idle" ? "idle" : "on"}`;
  return (
    <p
      data-geo="clock"
      data-clock-state={session.status}
      className="m-0 w-[5.6ch] font-display motion-safe:data-[clock-state=paused]:animate-clock-breathe text-[40px] leading-none font-bold tabular-nums tracking-[0.01em] sm:text-[44px] lg:text-[52px]"
      role="timer"
      aria-label={`${formatClock(ms)} left`}
    >
      <span key={jump} data-nudge className="inline-block origin-left motion-safe:animate-clock-nudge">
        {formatClock(ms)}
      </span>
    </p>
  );
}

/**
 * A hairline along the bar's lower edge that fills as the session runs: ochre for focus, moon
 * for breaks. Each 4 Hz step eases in 200 ms, inside the tick, so a jump (±5, Restart) glides.
 */
function Progress({ session }: { session: Session }) {
  const now = useNow();
  const p = progressAt(session, now);
  const focus = session.mode === "focus";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-5 bottom-0 h-[3px] overflow-hidden rounded-full bg-white/10">
      <span
        data-progress
        className={`block h-full origin-left rounded-full transition-[scale,opacity] duration-200 ease-[var(--ease-out)] ${focus ? "bg-ochre" : "bg-[#9fb0e8]"} ${session.status === "paused" ? "opacity-55" : ""}`}
        style={{ scale: `${p} 1` }}
      />
    </span>
  );
}

function ModeMenu({ session, settings, ready }: { session: Session; settings: Settings; ready: boolean }) {
  const { done, total } = roundDots(session, settings);
  const pick = (m: Mode) => act((t, at) => (t.mode === m && t.status === "idle" ? t : setMode(t, settings, m, at)));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-geo="mode"
        disabled={!ready}
        aria-label={`${modeLine(session, settings)}. ${done} of ${total} focus sessions done before a long break. Change session type`}
        className="group flex w-full max-w-[13.5rem] min-w-0 items-center gap-2 justify-self-start rounded-full px-2 py-1 text-left transition-colors hover:bg-white/10 data-[popup-open]:bg-white/10"
      >
        <span className="grid min-w-0 gap-1">
          <span className="truncate text-[15px] font-medium leading-none">{modeLine(session, settings)}</span>
          <span className="flex gap-1.5" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`size-[7px] rounded-full border border-on-room/70 transition-[background-color,border-color,scale] duration-300 ease-[var(--ease-out)] ${i < done ? "scale-110 border-ochre bg-ochre" : ""}`} />
            ))}
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="ml-auto size-4 shrink-0 opacity-75 transition-transform group-data-[popup-open]:rotate-180" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="top"
        sideOffset={10}
        className="w-48 rounded-2xl border border-sheet-line bg-sheet p-1.5 text-sheet-ink shadow-[0_18px_40px_-18px_rgb(10_12_30/0.6)] [text-shadow:none]"
      >
        {MODES.map((m) => (
          <DropdownMenuItem
            key={m}
            onClick={() => pick(m)}
            data-active={session.mode === m}
            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[15px] outline-none data-[highlighted]:bg-ink/8 data-[active=true]:font-bold"
          >
            {MODE_LABELS[m]}
            <span className="text-sm tabular-nums text-sheet-muted">{settings.minutes[m]} min</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AdjustButton({ session, delta, ready }: { session: Session; delta: 1 | -1; ready: boolean }) {
  const now = useNow(); // −5 turns off when a minute or less remains
  const ok = ready && canAdjust(session, delta, now);
  return (
    <button
      type="button"
      data-geo={delta > 0 ? "plus" : "minus"}
      disabled={!ok}
      aria-label={delta > 0 ? "+5 minutes" : "−5 minutes"}
      onClick={() => act((t, at) => adjust(t, delta, at))}
      className="tint h-11 w-[3.25rem] shrink-0 rounded-full text-[15px] font-bold tabular-nums"
    >
      {delta > 0 ? "+5" : "−5"}
    </button>
  );
}

function IconButton({ geo, label, disabled, onClick, children }: { geo: string; label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" data-geo={geo} aria-label={label} title={label} disabled={disabled} onClick={onClick} className="tint inline-grid size-11 shrink-0 place-items-center rounded-full">
      {children}
    </button>
  );
}
