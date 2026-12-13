"use client";
// The one on/off switch on paper (Sounds, Settings, Decor), so every panel's switch looks and
// answers the same: a halo on hover, the knob stretching toward where it will go while pressed,
// and a larger hit area than the drawn track.
import { Switch } from "@base-ui/react/switch";

type Props = {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

export function Toggle({ checked, onCheckedChange, ...rest }: Props) {
  return (
    <Switch.Root
      {...rest}
      checked={checked}
      onCheckedChange={(v) => onCheckedChange(v)}
      className="group relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-ink/18 transition-[background-color,box-shadow] duration-200 ease-[var(--ease-out)] after:absolute after:-inset-2 hover:bg-ink/28 hover:shadow-[0_0_0_4px_rgb(31_37_71/0.08)] data-[checked]:bg-rust data-[checked]:hover:bg-rust-dark data-[disabled]:opacity-45 data-[disabled]:hover:bg-ink/18 data-[disabled]:hover:shadow-none"
    >
      <Switch.Thumb className="block h-[18px] w-[18px] translate-x-[3px] rounded-full bg-paper shadow-[0_1px_3px_rgb(20_24_51/0.35)] transition-[translate,width] duration-200 ease-[var(--ease-out)] group-active:w-[22px] data-[checked]:translate-x-[23px] data-[checked]:group-active:translate-x-[19px] group-data-[disabled]:group-active:w-[18px]" />
    </Switch.Root>
  );
}
