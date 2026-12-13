"use client";
// The Settings panel body inside the floating bottom deck: three calm tabs under a segmented
// control (Timer, Session, Alerts), arranged in compact horizontal grids on desktop so every
// tab fits without scrolling while keeping the Snow Cabin visible above.
import { useState } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Tabs } from "@base-ui/react/tabs";
import {
  Bell,
  BellRing,
  Feather,
  Lightbulb,
  Minus,
  Moon,
  Play,
  Plus,
  Repeat,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { chime } from "@/audio/chime";
import { CHIMES, LIMITS, type ChimeId, type Mode, type Settings } from "@/core/schema";
import { isStorageBlocked, useSettings } from "@/store/nook";
import { resetSettings, updateSettings } from "@/store/settings";
import { SegmentedTabs } from "../segmented";
import { Toggle } from "../toggle";

const CHIME_LABELS: Record<ChimeId, string> = { wind: "Wind chime", bell: "Bell", bowl: "Bowl", off: "Off" };
const LENGTHS: { mode: Mode; label: string; step: number }[] = [
  { mode: "focus", label: "Focus", step: 5 },
  { mode: "short", label: "Short break", step: 1 },
  { mode: "long", label: "Long break", step: 5 },
];
type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
const FLOW: { key: Flag; label: string; hint?: string; icon: LucideIcon }[] = [
  { key: "autoStartBreaks", label: "Start breaks on their own", icon: Play },
  { key: "autoStartFocus", label: "Start focus after a break", icon: Repeat },
  { key: "checkIn", label: "Ask how it went", hint: "A short check-in when focus ends.", icon: Feather },
  { key: "breakSuggestions", label: "Break suggestions", hint: "Water, a stretch, a window.", icon: Lightbulb },
];

type Tab = "timer" | "session" | "alerts";
const TABS: { id: Tab; label: string }[] = [
  { id: "timer", label: "Timer" },
  { id: "session", label: "Session" },
  { id: "alerts", label: "Alerts" },
];
let lastTab: Tab = "timer"; // reopens on the tab you left

/** Steps a length: by 5 on the multiples of 5 (25 → 30, 3 → 5), by 1 for short ones, within the limits. */
const stepped = (v: number, dir: 1 | -1, step: number, [lo, hi]: readonly [number, number]) => {
  const next = step === 1 ? v + dir : dir > 0 ? Math.floor(v / step) * step + step : Math.ceil(v / step) * step - step;
  return Math.min(hi, Math.max(lo, next));
};

export function SettingsPanel() {
  const s = useSettings();
  const [tab, setTab] = useState<Tab>(lastTab);
  if (!s) return null;
  return (
    <div className="grid gap-3.5">
      {isStorageBlocked() && (
        <p role="status" className="m-0 flex gap-2 rounded-[12px] bg-rust/12 px-3 py-2 text-panel-control leading-snug">
          <TriangleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-rust" />
          This browser isn&apos;t saving Nook&apos;s data; it lasts until you close the tab.
        </p>
      )}

      <Tabs.Root
        value={tab}
        onValueChange={(v: Tab) => {
          lastTab = v;
          setTab(v);
        }}
        className="grid gap-3 sm:gap-4"
      >
        <SegmentedTabs label="Settings sections" tabs={TABS} attr="data-settings-tab" width="min-[420px]:w-[16.5rem]" />

        <Tabs.Panel value="timer" className="grid gap-3.5 outline-none">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
            {LENGTHS.map(({ mode, label, step }) => (
              <Stepper
                key={mode}
                label={label}
                value={s.minutes[mode]}
                unit="min"
                onStep={(dir) => updateSettings({ minutes: { ...s.minutes, [mode]: stepped(s.minutes[mode], dir, step, LIMITS[mode]) } })}
                min={LIMITS[mode][0]}
                max={LIMITS[mode][1]}
              />
            ))}
            <RoundsCard
              value={s.roundsBeforeLongBreak}
              min={LIMITS.rounds[0]}
              max={LIMITS.rounds[1]}
              onChange={(v) => updateSettings({ roundsBeforeLongBreak: v })}
            />
          </div>
          <p className="m-0 text-panel-note leading-snug text-sheet-muted">A running session keeps its length; changes start with the next one.</p>
        </Tabs.Panel>

        <Tabs.Panel value="session" className="grid gap-2 outline-none sm:grid-cols-2 sm:items-start sm:gap-6">
          <Group title="Between sessions">
            {FLOW.map((f) => (
              <SwitchRow key={f.key} icon={f.icon} label={f.label} hint={f.hint} checked={s[f.key]} onChange={(v) => updateSettings({ [f.key]: v })} />
            ))}
          </Group>
          <Group title="In the room">
            <SwitchRow
              icon={Sparkles}
              label="Fade the controls while focusing"
              checked={s.fadeWhileFocusing}
              onChange={(v) => updateSettings({ fadeWhileFocusing: v })}
            />
            <SwitchRow
              icon={Moon}
              label="Calm motion"
              hint="Stills the snow, the flicker and the steam. The room still changes with the session."
              checked={s.calmMotion}
              onChange={(v) => updateSettings({ calmMotion: v })}
            />
          </Group>
        </Tabs.Panel>

        <Tabs.Panel value="alerts" className="grid gap-4 outline-none sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)] sm:items-start sm:gap-6">
          <Group title="When a session ends">
            <ChimeRow value={s.chime} />
            <NotificationRow on={s.notifications} />
          </Group>
          <ResetFooter />
        </Tabs.Panel>
      </Tabs.Root>
    </div>
  );
}

// ---- layout pieces ----

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid sm:gap-0.5" aria-label={title}>
      <h3 className="m-0 mb-1 text-panel-section font-bold tracking-widest text-sheet-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Tile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-ink text-ochre">
      <Icon className="size-[16px]" strokeWidth={2.2} />
    </span>
  );
}

function Row({ icon, label, hint, id, children }: { icon: LucideIcon; label: string; hint?: React.ReactNode; id?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center gap-2.5 py-0.5 sm:min-h-11 sm:py-1">
      <Tile icon={icon} />
      <div className="min-w-0 flex-1">
        {id ? (
          <label htmlFor={id} className="block text-panel-body leading-tight font-medium">
            {label}
          </label>
        ) : (
          <span className="block text-panel-body leading-tight font-medium">{label}</span>
        )}
        {hint && <p className="m-0 mt-0.5 text-panel-note leading-snug text-sheet-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function SwitchRow(props: { icon: LucideIcon; label: string; hint?: React.ReactNode; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  const id = `set-${props.label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <Row icon={props.icon} label={props.label} hint={props.hint} id={id}>
      <Toggle id={id} checked={props.checked} disabled={props.disabled} onCheckedChange={props.onChange} />
    </Row>
  );
}

const stepBtn =
  "grid size-8 place-items-center rounded-full bg-ink/8 transition-[background-color,scale] duration-150 hover:bg-ink/14 active:scale-[0.94] disabled:opacity-35 disabled:active:scale-100";

/** A compact stepper card: the label, the minutes, − and + below. */
function Stepper({ label, value, unit, min, max, onStep }: { label: string; value: number; unit: string; min: number; max: number; onStep: (dir: 1 | -1) => void }) {
  return (
    <div role="group" aria-label={`${label} minutes`} className="grid justify-items-center gap-1.5 rounded-[14px] bg-ink/6 px-1.5 py-2.5">
      <span className="text-panel-note font-medium text-sheet-muted">{label}</span>
      <span className="font-display text-[26px] leading-none font-bold tabular-nums" aria-live="polite">
        {value}
        <span className="ml-0.5 font-sans text-panel-note font-medium text-sheet-muted">{unit}</span>
      </span>
      <span className="flex gap-2">
        <button type="button" aria-label={`Shorter ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onStep(-1)} className={stepBtn}>
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <button type="button" aria-label={`Longer ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onStep(1)} className={stepBtn}>
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </span>
    </div>
  );
}

function RoundsCard({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const label = "rounds before a long break";
  return (
    <div role="group" aria-label={label} className="grid h-full justify-items-center gap-1.5 rounded-[14px] bg-ink/6 px-1.5 py-2.5">
      <span className="text-panel-note font-medium text-sheet-muted">Rounds</span>
      <span className="font-display text-[26px] leading-none font-bold tabular-nums" aria-live="polite">
        {value}
        <span className="ml-0.5 font-sans text-panel-note font-medium text-sheet-muted">×</span>
      </span>
      <span className="flex gap-2">
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={stepBtn}>
          <Minus aria-hidden="true" className="size-4" />
        </button>
        <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} className={stepBtn}>
          <Plus aria-hidden="true" className="size-4" />
        </button>
      </span>
    </div>
  );
}

// ---- rows with their own states ----

function ChimeRow({ value }: { value: ChimeId }) {
  return (
    <div className="grid gap-2 py-1">
      <div className="flex items-center gap-2.5">
        <Tile icon={Bell} />
        <span id="chime-label" className="flex-1 text-panel-body leading-tight font-medium">
          Chime
        </span>
        <button
          type="button"
          disabled={value === "off"}
          onClick={() => chime.test(value)}
          className="h-8 rounded-full border border-ink/25 px-3 text-panel-control font-bold transition-[background-color,scale] duration-150 hover:bg-ink/8 active:scale-[0.96] disabled:opacity-35 disabled:active:scale-100"
        >
          Test
        </button>
      </div>
      <RadioGroup value={value} onValueChange={(id: ChimeId) => updateSettings({ chime: id })} aria-labelledby="chime-label" className="flex flex-wrap gap-1.5 pl-[42px]">
        {CHIMES.map((id) => (
          <Radio.Root
            key={id}
            value={id}
            className="inline-flex h-8 items-center rounded-full border border-ink/20 px-3 text-panel-control font-medium transition-[background-color,color,border-color] duration-200 hover:bg-ink/8 data-[checked]:border-rust data-[checked]:bg-rust data-[checked]:font-bold data-[checked]:text-rust-ink"
          >
            {CHIME_LABELS[id]}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  );
}

type Permission = NotificationPermission | "unsupported";
const permissionNow = (): Permission => (typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported");

function NotificationRow({ on }: { on: boolean }) {
  const [perm, setPerm] = useState<Permission>(permissionNow);
  const change = async (v: boolean) => {
    updateSettings({ notifications: v });
    if (v && perm === "default") {
      try {
        setPerm(await Notification.requestPermission());
      } catch {
        setPerm(permissionNow());
      }
    }
  };
  const hint =
    perm === "unsupported" ? (
      "This browser can't show notifications."
    ) : perm === "denied" ? (
      <span className="text-rust-dark">Notifications are blocked in your browser settings.</span>
    ) : (
      "Reaches you in another tab or app."
    );
  return <SwitchRow icon={BellRing} label="Notification" hint={hint} checked={on && perm === "granted"} disabled={perm === "unsupported" || perm === "denied"} onChange={change} />;
}

function ResetFooter() {
  const [asking, setAsking] = useState(false);
  return (
    // fixed height: the confirm swaps in without moving anything
    <footer className="flex h-[84px] items-start border-t border-sheet-line pt-3 sm:h-auto sm:min-h-[84px] sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
      {asking ? (
        <div className="grid w-full gap-2" role="group" aria-label="Reset settings">
          <p className="m-0 text-panel-control leading-snug">Reset every setting to its default? Your history, tasks and sounds stay.</p>
          <div className="flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => {
                resetSettings();
                setAsking(false);
              }}
              className="h-8 rounded-full bg-rust px-3.5 text-panel-control font-bold text-rust-ink transition-transform duration-150 active:scale-[0.96]"
            >
              Reset settings
            </button>
            <button type="button" onClick={() => setAsking(false)} className="h-8 rounded-full px-3.5 text-panel-control font-medium transition-[background-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-ink/8 active:scale-[0.97]">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-1">
          <h3 className="m-0 hidden text-panel-section font-bold tracking-widest text-sheet-muted uppercase sm:block">Defaults</h3>
          <button type="button" onClick={() => setAsking(true)} className="h-8 origin-left rounded-full px-1 text-left text-panel-control font-medium text-sheet-muted underline decoration-sheet-line underline-offset-4 transition-[color,text-decoration-color,scale] duration-150 ease-[var(--ease-out)] hover:text-sheet-ink hover:decoration-sheet-ink active:scale-[0.97]">
            Reset to defaults…
          </button>
        </div>
      )}
    </footer>
  );
}
