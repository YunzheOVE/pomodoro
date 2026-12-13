"use client";
// The room name, the sound chip and the nav (PLAN §2): top left and top right on desktop,
// a row of four labelled icons on phones (Tasks, Sounds, Day, Settings). Owned by sounds-panel after the contracts step
// (the sound chip's states: Sound on, Muted, "Tap to resume sound", Retry). Each panel's body lives in ui/panels/, owned by its feature.
import { useEffect, useRef, useState } from "react";
import { Armchair, AudioLines, CalendarDays, DoorOpen, ListTodo, Maximize2, Play, RotateCw, Settings2, Volume2, VolumeX } from "lucide-react";
import { BUILT_ROOMS } from "@/rooms/index";
import { useSession } from "@/store/nook";
import { resumeAudio, useAudioStatus, useSounds } from "@/store/sounds";
import { DayPanel } from "./panels/day";
import { DecorTray } from "./panels/decor";
import { RoomsPanel } from "./panels/rooms";
import { SettingsPanel } from "./panels/settings";
import { SoundsPanel } from "./panels/sounds";
import { TasksPanel } from "./panels/tasks";
import { setPanel, usePanel, type Panel } from "./panel-store";
import { chipState, shouldPlay } from "./panels/sounds-mix";
import { Sheet } from "./sheet";

type SheetPanel = Exclude<Panel, "decor">;
const ALL: { id: Panel; label: string; icon: typeof AudioLines; body?: () => React.ReactNode }[] = [
  { id: "rooms", label: "Rooms", icon: DoorOpen, body: RoomsPanel },
  { id: "decor", label: "Decor", icon: Armchair },
  { id: "tasks", label: "Tasks", icon: ListTodo, body: TasksPanel },
  { id: "sounds", label: "Sounds", icon: AudioLines, body: SoundsPanel },
  { id: "day", label: "Day", icon: CalendarDays, body: DayPanel },
  { id: "settings", label: "Settings", icon: Settings2, body: SettingsPanel },
];
// Rooms shows once there is a second room to pick (M9)
const NAV = ALL.filter((n) => n.id !== "rooms" || BUILT_ROOMS.length > 1);

type Props = { roomName: string; muted: boolean; onMute: () => void; onFullscreen: () => void; away: boolean };

export function TopBar({ roomName, muted, onMute, onFullscreen, away }: Props) {
  const panel = usePanel();
  const sheetPanel: SheetPanel | null = panel && panel !== "decor" ? panel : null;
  // the closing sheet keeps its title and body until it has slid away
  const [last, setLast] = useState<SheetPanel | null>(sheetPanel);
  if (sheetPanel && sheetPanel !== last) setLast(sheetPanel);
  const open = NAV.find((n) => n.id === (sheetPanel ?? last));
  const header = useRef<HTMLElement>(null);
  // the cards over the room (check-in, break, note) sit below whatever the header covers,
  // which is two rows when a narrow phone wraps the room name under the nav
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const root = document.documentElement;
    const measure = () => {
      let bottom = 0;
      for (const c of el.children) bottom = Math.max(bottom, c.getBoundingClientRect().bottom);
      root.style.setProperty("--header-bottom", `${Math.ceil(bottom)}px`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--header-bottom");
    };
  }, []);
  return (
    <>
      {/* the name stays on one line; when a phone is too narrow for name and nav (320 px) the
          name's row drops below the nav instead of wrapping its words */}
      <header ref={header} className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap-reverse items-start justify-between gap-x-1.5 gap-y-2 px-2 py-2.5 sm:flex-nowrap sm:gap-x-3 sm:p-4">
        <div className="pointer-events-auto flex min-h-[48px] items-center gap-1.5 sm:min-h-0 sm:gap-2">
          <h1 data-geo="room-name" data-away={away} className="m-0 font-display text-[17px] leading-none font-bold whitespace-nowrap [text-shadow:var(--room-shadow)] sm:text-[26px]">
            {roomName}
          </h1>
          <SoundChip muted={muted} onMute={onMute} away={away} />
        </div>
        <nav aria-label="Panels" data-geo="nav" data-away={away} className="glass pointer-events-auto ml-auto flex items-center gap-0 rounded-full px-2 py-0.5 sm:gap-0.5 sm:p-1">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-geo={`nav-${id}`}
              aria-pressed={panel === id}
              onClick={() => setPanel(panel === id ? null : id)}
              className="flex h-11 w-[41px] flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-[background-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-white/12 active:scale-[0.95] active:bg-white/24 aria-pressed:bg-white/20 sm:h-9 sm:w-auto sm:flex-row sm:gap-1.5 sm:px-3.5 sm:text-[14px]"
            >
              <Icon aria-hidden="true" className="size-[17px] sm:size-4" />
              {label}
            </button>
          ))}
          <button
            type="button"
            data-geo="nav-fullscreen"
            onClick={onFullscreen}
            aria-label="Full screen (F)"
            title="Full screen (F)"
            aria-keyshortcuts="F"
            className="hidden size-9 place-items-center rounded-full transition-[background-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-white/12 active:scale-[0.94] active:bg-white/24 sm:grid"
          >
            <Maximize2 aria-hidden="true" className="size-4" />
          </button>
        </nav>
      </header>

      <Sheet open={!!sheetPanel} onClose={() => setPanel(null)} title={open?.label ?? ""}>
        {open?.body && <open.body />}
      </Sheet>
      <DecorTray open={panel === "decor"} onClose={() => {
        setPanel(null);
        header.current?.querySelector<HTMLElement>("[data-geo=nav-decor]")?.focus();
      }} />
    </>
  );
}

const CHIP = {
  on: { icon: Volume2, text: "Sound on", title: "Mute (M)" },
  muted: { icon: VolumeX, text: "Muted", title: "Unmute (M)" },
  locked: { icon: Play, text: "Tap to resume sound", title: "Tap to resume sound" },
  failed: { icon: RotateCw, text: "Retry sound", title: "Sound couldn't start. Retry" },
} as const;

/**
 * Mute by default; while sound waits for a tap after a reload it resumes instead, and when
 * Web Audio failed it retries. Grows to the right only (desktop), so nothing else moves.
 */
function SoundChip({ muted, onMute, away }: { muted: boolean; onMute: () => void; away: boolean }) {
  const status = useAudioStatus();
  const session = useSession();
  const pauseOnBreak = useSounds()?.pauseOnBreak ?? false;
  const playing = !!session && shouldPlay(session.status === "running", session.mode !== "focus", pauseOnBreak, false);
  const state = chipState(status, muted, playing);
  const { icon: Icon, text, title } = CHIP[state];
  const alert = state === "locked" || state === "failed";
  // a wrapper fades it with the header while focusing (unless it is asking for a tap), so the
  // fade's transition doesn't replace the chip's own press and colour transitions
  return (
    <span data-away={away && !alert} className="inline-flex">
      <button
        type="button"
        data-geo="sound"
        data-state={state}
        onClick={() => {
          resumeAudio(); // inside the click: browsers only start audio from one
          if (!alert) onMute();
        }}
        aria-pressed={alert ? undefined : state === "muted"}
        aria-keyshortcuts="M"
        // the name starts with the visible label, so voice control can say it
        aria-label={alert ? text : `${text}, mute`}
        title={title}
        className="glass inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-medium transition-[background-color,box-shadow,scale] duration-200 ease-[var(--ease-out)] hover:bg-white/20 active:scale-[0.97] active:bg-white/26 data-[state=failed]:shadow-[inset_0_0_0_1.5px_var(--rust)] data-[state=locked]:shadow-[inset_0_0_0_1.5px_var(--ochre)] sm:w-[6.75rem] sm:px-3 data-[state=failed]:sm:w-auto data-[state=locked]:sm:w-auto"
      >
        <Icon aria-hidden="true" className="size-4 shrink-0" />
        {/* phones show the icon only (the nav needs the room); its ring marks a tap or a retry */}
        <span aria-hidden="true" className="hidden whitespace-nowrap sm:inline">
          {text}
        </span>
      </button>
    </span>
  );
}
