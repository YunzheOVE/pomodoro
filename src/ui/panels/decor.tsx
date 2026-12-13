"use client";
// Compact tray for choices that need a clear view of the room.
import { useEffect, useRef, useState } from "react";
import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Tabs } from "@base-ui/react/tabs";
import {
  Armchair,
  BookOpen,
  Columns2,
  Flame,
  Flower2,
  Frame,
  Library,
  PawPrint,
  Sparkles,
  Square,
  type LucideIcon,
} from "lucide-react";
import {
  DECOR_PRESETS,
  DEFAULT_DECOR,
  matchingDecorPreset,
  type ChairStyle,
  type CurtainStyle,
  type DeskStyle,
  type LeftWallStyle,
  type RightWallStyle,
  type RugStyle,
  type SillStyle,
} from "@/core/decor";
import { DEFAULT_PET, PET_KINDS, PET_META, type PetKind } from "@/core/pet";
import { applyDecorPreset, updateDecor, useDecor } from "@/store/decor";
import { setPet, usePet } from "@/store/pet";
import { Toggle } from "../toggle";

type Category = "presets" | "pet" | "chair" | "rug" | "desk" | "curtains" | "leftWall" | "rightWall" | "sill" | "hearth";

const CATEGORIES: { id: Category; label: string; icon: LucideIcon }[] = [
  { id: "presets", label: "Presets", icon: Sparkles },
  { id: "pet", label: "Pet", icon: PawPrint },
  { id: "chair", label: "Chair", icon: Armchair },
  { id: "rug", label: "Rug", icon: Square },
  { id: "desk", label: "Desk", icon: BookOpen },
  { id: "curtains", label: "Curtains", icon: Columns2 },
  { id: "leftWall", label: "Left wall", icon: Library },
  { id: "rightWall", label: "Right wall", icon: Frame },
  { id: "sill", label: "Sill", icon: Flower2 },
  { id: "hearth", label: "Hearth", icon: Flame },
];

const CHAIRS: { id: ChairStyle; label: string }[] = [
  { id: "wingback", label: "Wingback" },
  { id: "club", label: "Club" },
  { id: "nordic", label: "Nordic" },
];
const RUGS: { id: RugStyle; label: string }[] = [
  { id: "fringed", label: "Fringed" },
  { id: "oval", label: "Braided" },
  { id: "layered", label: "Layered" },
];
const DESKS: { id: DeskStyle; label: string }[] = [
  { id: "classic", label: "Classic" },
  { id: "drawer", label: "Drawers" },
];
const CURTAINS: { id: CurtainStyle; label: string }[] = [
  { id: "linen", label: "Linen" },
  { id: "sheer", label: "Sheer" },
  { id: "off", label: "Off" },
];
const LEFT_WALLS: { id: LeftWallStyle; label: string }[] = [
  { id: "shelf-print", label: "Shelf" },
  { id: "constellation", label: "Stars" },
  { id: "print-shelf", label: "Print" },
  { id: "empty", label: "Empty" },
];
const RIGHT_WALLS: { id: RightWallStyle; label: string }[] = [
  { id: "pegs-clock", label: "Clock" },
  { id: "bookcase", label: "Bookcase" },
  { id: "tapestry", label: "Tapestry" },
  { id: "empty", label: "Empty" },
];
const SILLS: { id: SillStyle; label: string }[] = [
  { id: "plant", label: "Plant" },
  { id: "candle", label: "Candle" },
  { id: "empty", label: "Empty" },
];

const PRESET_NOTE: Record<string, string> = {
  hearth: "Tufted wingback, fringed rug & hearth tools",
  alcove: "Timber beams, bookcase & winter stars",
  nordic: "Curved-oak chair, tapestry & sheer linen",
};

let lastCategory: Category = "presets";
const EXIT_MS = 150;

export function DecorTray({ open, onClose }: { open: boolean; onClose: () => void }) {
  const decor = useDecor() ?? DEFAULT_DECOR;
  const pet: PetKind = usePet() ?? DEFAULT_PET;
  const activePreset = matchingDecorPreset(decor);
  const [category, setCategory] = useState<Category>(lastCategory);
  const tray = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open) tray.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if ((e.target as HTMLElement | null)?.closest("[role=menu], [role=dialog]")) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // stay mounted while sliding away, so closing matches the sheets instead of vanishing
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const id = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(id);
  }, [open, mounted]);

  if (!mounted) return null;

  return (
    <section
      ref={tray}
      role="region"
      aria-label="Decor"
      data-decor-tray
      data-closing={!open || undefined}
      inert={!open}
      className={`nook-panel ${open ? "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-3 motion-safe:duration-200" : "pointer-events-none motion-safe:animate-out motion-safe:fade-out-0 motion-safe:slide-out-to-bottom-3 motion-safe:duration-150 motion-safe:fill-mode-forwards motion-reduce:hidden"} motion-safe:ease-[var(--ease-out)]`}
    >
      <Tabs.Root
        value={category}
        onValueChange={(v: Category) => {
          lastCategory = v;
          setCategory(v);
        }}
      >
        <div className="flex items-center gap-2 border-b border-sheet-line px-3 py-2">
          <Tabs.List
            aria-label="Decor categories"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pr-4 [mask-image:linear-gradient(to_right,black_0%,black_88%,transparent_100%)] lg:pr-0 lg:[mask-image:none]"
          >
            {CATEGORIES.map(({ id, label, icon: Icon }) => (
              <Tabs.Tab
                key={id}
                value={id}
                data-decor-cat={id}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-panel-note font-medium whitespace-nowrap text-sheet-muted transition-[background-color,color,scale] duration-150 ease-[var(--ease-out)] hover:bg-ink/8 hover:text-sheet-ink active:scale-[0.96] data-[active]:bg-ink data-[active]:font-bold data-[active]:text-ochre"
              >
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                {label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <button
            type="button"
            onClick={onClose}
            className="h-8 shrink-0 rounded-full bg-rust px-3.5 text-panel-note font-bold text-rust-ink transition-[background-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-[#9c4430] active:scale-[0.96]"
          >
            Done
          </button>
        </div>

        <div className="min-h-[54px] px-3.5 py-2.5">
          <Tabs.Panel value="presets" className="flex flex-wrap items-center gap-2 outline-none">
            <div role="group" aria-label="Cabin presets" className="flex flex-wrap items-center gap-1.5">
              {DECOR_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={activePreset === p.id}
                  onClick={() => applyDecorPreset(p.id)}
                  className="h-9 rounded-full border border-ink/20 px-4 text-panel-control font-medium transition-[background-color,color,border-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-ink/8 active:scale-[0.96] aria-pressed:border-rust aria-pressed:bg-rust aria-pressed:font-bold aria-pressed:text-rust-ink"
                >
                  {p.label}
                </button>
              ))}
              <span
                aria-hidden={activePreset !== null || undefined}
                className={`px-1.5 text-panel-note font-medium text-sheet-muted transition-opacity duration-150 ${activePreset === null ? "opacity-100" : "opacity-0"}`}
              >
                Custom
              </span>
            </div>
            <span className="ml-auto hidden text-panel-note text-sheet-muted sm:inline">
              {activePreset ? PRESET_NOTE[activePreset] : "Your custom cabin mix"}
            </span>
          </Tabs.Panel>

          <Tabs.Panel value="pet" className="outline-none">
            <RadioStrip
              label="Companion"
              value={pet}
              options={PET_KINDS.map((id) => ({ id, label: PET_META[id].name }))}
              onChange={setPet}
            />
          </Tabs.Panel>

          <Tabs.Panel value="chair" className="outline-none">
            <RadioStrip label="Chair" value={decor.chair} options={CHAIRS} onChange={(chair) => updateDecor({ chair })} />
          </Tabs.Panel>

          <Tabs.Panel value="rug" className="outline-none">
            <RadioStrip label="Rug" value={decor.rug} options={RUGS} onChange={(rug) => updateDecor({ rug })} />
          </Tabs.Panel>

          <Tabs.Panel value="desk" className="outline-none">
            <RadioStrip label="Desk" value={decor.desk} options={DESKS} onChange={(desk) => updateDecor({ desk })} />
          </Tabs.Panel>

          <Tabs.Panel value="curtains" className="outline-none">
            <RadioStrip label="Curtains" value={decor.curtains} options={CURTAINS} onChange={(curtains) => updateDecor({ curtains })} />
          </Tabs.Panel>

          <Tabs.Panel value="leftWall" className="outline-none">
            <RadioStrip label="Left wall" value={decor.leftWall} options={LEFT_WALLS} onChange={(leftWall) => updateDecor({ leftWall })} />
          </Tabs.Panel>

          <Tabs.Panel value="rightWall" className="flex flex-wrap items-center gap-2 outline-none">
            <RadioStrip label="Right wall" value={decor.rightWall} options={RIGHT_WALLS} onChange={(rightWall) => updateDecor({ rightWall })} />
            <span className="text-panel-note text-sheet-muted landscape:min-[730px]:hidden">Shown in wide view</span>
          </Tabs.Panel>

          <Tabs.Panel value="sill" className="outline-none">
            <RadioStrip label="Window sill" value={decor.sill} options={SILLS} onChange={(sill) => updateDecor({ sill })} />
          </Tabs.Panel>

          <Tabs.Panel value="hearth" className="flex flex-wrap items-center gap-x-5 gap-y-2 outline-none">
            <SwitchChip label="Beams & pine garland" checked={decor.garland} onChange={(garland) => updateDecor({ garland })} />
            <SwitchChip label="Hearth stone & fire tools" checked={decor.hearthTools} onChange={(hearthTools) => updateDecor({ hearthTools })} />
          </Tabs.Panel>
        </div>
      </Tabs.Root>
    </section>
  );
}

function RadioStrip<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <RadioGroup value={value} onValueChange={onChange} aria-label={label} className="flex flex-wrap items-center gap-1.5">
      {options.map((opt) => (
        <Radio.Root
          key={opt.id}
          value={opt.id}
          className="inline-flex h-9 items-center rounded-full border border-ink/20 px-4 text-panel-control font-medium transition-[background-color,color,border-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-ink/8 active:scale-[0.96] data-[checked]:border-rust data-[checked]:bg-rust data-[checked]:font-bold data-[checked]:text-rust-ink"
        >
          {opt.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

function SwitchChip({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = `decor-sw-${label.toLowerCase().replace(/\W+/g, "-")}`;
  const labelId = `${id}-label`;
  return (
    <div className="flex h-9 items-center gap-2.5">
      <Toggle id={id} aria-labelledby={labelId} checked={checked} onCheckedChange={onChange} />
      <label id={labelId} htmlFor={id} className="cursor-pointer text-panel-control font-medium">
        {label}
      </label>
    </div>
  );
}
