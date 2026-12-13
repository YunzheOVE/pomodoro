"use client";
// The full panels share a stable footprint. Longer lists scroll inside it.
import { createContext, useState } from "react";
import { X } from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { useKeyboardLift } from "./use-keyboard-lift";

type Props = { open: boolean; onClose: () => void; title: string; children: React.ReactNode };

/** The slot in the sheet's title row where a panel's section tabs sit (see SegmentedTabs). */
export const SheetToolbar = createContext<HTMLElement | null>(null);

export function Sheet({ open, onClose, title, children }: Props) {
  const lift = useKeyboardLift();
  const [toolbar, setToolbar] = useState<HTMLDivElement | null>(null);
  return (
    <Dialog.Root
      open={open}
      modal={false}
      onOpenChange={(next, details) => {
        if (next) return;
        if (details.reason === "focus-out") {
          details.cancel();
          return;
        }
        if (details.reason === "outside-press") {
          const target = details.event?.target as HTMLElement | null;
          if (target?.closest("[data-geo=nav]")) {
            details.cancel();
            return;
          }
        }
        onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Popup
          style={lift > 0 ? { bottom: `calc(${lift}px + var(--panel-bottom))`, maxHeight: `calc(100dvh - ${lift}px - var(--panel-bottom) - 0.625rem)` } : undefined}
          className="nook-panel flex h-[min(28rem,54dvh)] flex-col transition-[translate,opacity] duration-200 ease-[var(--ease-out)] data-[ending-style]:duration-160 data-[starting-style]:translate-y-6 data-[starting-style]:opacity-0 data-[ending-style]:translate-y-6 data-[ending-style]:opacity-0 sm:h-[min(24rem,58dvh)]"
        >
          {/* title, then the panel's section tabs (empty for panels without), then close; on a
              narrow phone the tabs take a second line under the title */}
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-sheet-line px-4 py-2.5 sm:px-5">
            <Dialog.Title className="m-0 font-display text-xl leading-none font-bold">{title}</Dialog.Title>
            <div ref={setToolbar} className="order-last w-full empty:hidden min-[420px]:order-none min-[420px]:w-auto" />
            <Dialog.Close aria-label="Close" className="ml-auto grid size-8 place-items-center rounded-full transition-[background-color,scale] duration-150 ease-[var(--ease-out)] hover:bg-ink/8 active:scale-[0.94] active:bg-ink/12">
              <X aria-hidden="true" className="size-[18px]" />
            </Dialog.Close>
          </div>
          <SheetToolbar.Provider value={toolbar}>
            <div key={title} className="min-h-0 flex-1 no-scrollbar overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:py-4">{children}</div>
          </SheetToolbar.Provider>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Placeholder text for a panel whose feature hasn't landed yet. */
export function Arrives({ children }: { children: React.ReactNode }) {
  return <p className="m-0 max-w-[36ch] text-[15px] leading-relaxed text-sheet-muted">{children}</p>;
}
