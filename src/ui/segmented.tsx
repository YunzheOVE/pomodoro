"use client";
// A panel's section tabs (Sounds: Mix / Music; Settings: Timer / Session / Alerts) as one
// segmented control with a sliding indicator. Inside a sheet it renders into the title row
// (a portal into the sheet's toolbar slot; React still sees it inside its Tabs.Root), so the
// body starts with content instead of a row of tabs.
import { useContext } from "react";
import { createPortal } from "react-dom";
import { Tabs } from "@base-ui/react/tabs";
import { SheetToolbar } from "./sheet";

type Props = { label: string; tabs: readonly { id: string; label: string }[]; attr: string; width: string };

export function SegmentedTabs({ label, tabs, attr, width }: Props) {
  const slot = useContext(SheetToolbar);
  const list = (
    <Tabs.List aria-label={label} className={`relative grid w-full rounded-full bg-ink/8 p-0.5 ${width}`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      <Tabs.Indicator className="absolute top-0.5 bottom-0.5 left-0 w-[var(--active-tab-width)] translate-x-[var(--active-tab-left)] rounded-full bg-sheet shadow-[0_1px_2px_rgb(20_24_51/0.12),0_2px_8px_-2px_rgb(20_24_51/0.18)] transition-[translate,width] duration-200 ease-[var(--ease-out)]" />
      {tabs.map((t) => (
        <Tabs.Tab
          key={t.id}
          value={t.id}
          {...{ [attr]: t.id }}
          className="relative z-[1] h-7 rounded-full px-3 text-panel-control font-medium text-sheet-muted transition-[color,scale] duration-150 ease-[var(--ease-out)] hover:text-sheet-ink active:scale-[0.96] data-[active]:font-bold data-[active]:text-sheet-ink"
        >
          {t.label}
        </Tabs.Tab>
      ))}
    </Tabs.List>
  );
  return slot ? createPortal(list, slot) : list;
}
