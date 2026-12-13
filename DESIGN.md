---
name: Nook
description: A cozy study timer. The Snow Cabin keeps time as you focus.
colors:
  ink: "#1f2547"
  ink-deep: "#141833"
  ochre: "#e2a145"
  rust: "#b4533a"
  rust-hover: "#9c4430"
  rust-ink: "#fbf4e6"
  paper: "#efe6d2"
  moon: "#9fb0e8"
  on-room: "#fbf6ea"
  on-room-2: "rgb(251 246 234 / 0.78)"
  veil: "rgb(255 255 255 / 0.1)"
  veil-line: "rgb(255 255 255 / 0.24)"
  veil-tint: "rgb(255 255 255 / 0.07)"
  veil-tint-hover: "rgb(255 255 255 / 0.16)"
  sheet: "#f6efdf"
  sheet-ink: "#1f2547"
  sheet-muted: "#565673"
  sheet-line: "#ddd1b6"
typography:
  clock:
    fontFamily: "Alegreya, Georgia, serif"
    fontSize: "40px (44px from 640px, 52px from 1024px)"
    fontWeight: 700
  display:
    fontFamily: "Alegreya, Georgia, serif"
    fontSize: "19px to 26px"
    fontWeight: 700
  body:
    fontFamily: "Alegreya Sans, system-ui, sans-serif"
    fontSize: "13px to 15px"
    fontWeight: 400
  label-strong:
    fontFamily: "Alegreya Sans, system-ui, sans-serif"
    fontSize: "14px to 15px"
    fontWeight: 700
rounded:
  card: "18px"
  bar: "20px"
  sheet: "22px"
  pill: "999px"
components:
  button-primary:
    backgroundColor: "{colors.rust}"
    hoverBackgroundColor: "{colors.rust-hover}"
    textColor: "{colors.rust-ink}"
    rounded: "{rounded.pill}"
    height: "44px"
  button-tint:
    backgroundColor: "{colors.veil-tint}"
    hoverBackgroundColor: "{colors.veil-tint-hover}"
    border: "1px solid {colors.veil-line}"
    rounded: "{rounded.pill}"
  glass:
    backgroundColor: "{colors.veil}"
    backdropFilter: "blur(12px) saturate(1.15)"
    border: "1px solid {colors.veil-line}"
    textColor: "{colors.on-room}"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.sheet-ink}"
    rounded: "{rounded.sheet}"
---

# Design System: Nook (Snow Cabin)

Tokens live in `src/app/nook.css` (`:root` and `@theme inline`); fonts load in `src/app/layout.tsx`. The room is drawn in code (`src/rooms/ink.ts`, `src/rooms/cabin/`). The look was chosen from four style samples (sample 3, the Snow Cabin linocut); the throwaway samples are no longer in the repo.

## Overview

**Creative North Star: "The Room Is the Timer"**

One room, the Snow Cabin, fills the screen as a linocut print: indigo ink and ochre on warm paper, with carved edges and flecks of paper where the ink didn't take. The stove starts a focus at a resting burn, so stoking it always shows (taller flames, sparks, a warm pool across the floor); over a focus it burns down to embers, dusk turns to night, the moon rises and the snow drifts up the sill. A break warms the fire back to its resting burn, glows the lantern low and boils the kettle, so stoking or lighting still shows on a break. Pausing damps the fire and sends up a curl of smoke. The room carries the state first; the clock is the precise backup.

The header and room notices use clear glass with a light blur, a lit top edge and a soft text shadow. The timer bar sits on the bright rust rug, so its glass (`glass-deep`) is tinted with the room's ink to keep the clock readable. Bottom panels use warm paper and leave the rest of the room undimmed.

**Key characteristics**
- The scene is the interface: fire, light and night follow the session's progress; breaks rest the room.
- Glass over the room, paper for panels, rust for the single primary action, ochre for focus and highlights.
- Alegreya (serif) for the clock, the room name, card headings and sheet titles; Alegreya Sans for everything else.
- Every control has a fixed slot, so nothing moves when its content changes (the acceptance scripts measure this).

## Colors

- **Ink** (`--ink`) and **Deep Ink** (`--ink-deep`): the print's dark, the page background and the sheet's text.
- **Ochre** (`--ochre`) marks focus on glass, round dots, and warm light in the print. Paper panels use an ink focus ring.
- **Rust** (`--rust`) with **Rust Ink** (`--rust-ink`) text marks the primary timer action and selected Decor choices. Dark rust (`--rust-dark`) keeps small error text legible on paper.
- **Paper** (`--paper`) and **Moon** (`--moon`): the print's light and the night sky.
- **On Room** (`--on-room`, `--on-room-2`): text on glass, strong and secondary, always with `--room-shadow`.
- **Veil** tokens: the glass fill, its border and the tint for controls inside glass. Controls in glass use the `tint` utility, never a second blur.
- **Sheet** tokens: the paper panels (`--sheet`, `--sheet-ink`, `--sheet-muted`, `--sheet-line`).

## Typography

- **Clock:** Alegreya 700, 40px (44px from 640px, 52px from 1024px), tabular figures in a fixed 5.6ch box so it never reflows.
- **Room name:** Alegreya 700, 22px (26px from 640px), top left.
- **Card headings and sheet titles** use Alegreya 700. Panel titles are 20px.
- **Panel text** uses Alegreya Sans with 15px body text, 14px controls, 13px notes, and 12px section labels. On touch screens, text entry fields use at least 16px.

## Layout

- **The room** is a fixed full-viewport canvas with landscape and portrait compositions. The timer and open panels can lift above the phone keyboard while the canvas keeps its layout.
- **Header** puts the room name and sound chip on the left and Decor, Tasks, Sounds, Day, and Settings on the right. The room name moves below the navigation on very narrow screens. Full screen appears on wider screens.
- **Timer bar:** ink-tinted glass, bottom center, up to 760px wide (the music player keeps the corner beside it). A 3px progress line along its lower edge fills ochre for focus and moon for breaks. Clock, intention line and mode menu, then the controls (Restart, −5, the primary action, +5, Skip). On phones the controls take a second row; under 360px the primary action shows its icon only (the label stays for screen readers).
- **Cards (check-in, break, note greeting):** glass, top center, up to 400px wide. They sit below the header (72px from the top) and move up beside it only from 1280px, where they fit between the room name and the nav. Their single column is `minmax(0, 1fr)`, so a long intention (up to 200 characters, clamped to two lines) never pushes the buttons out.
- **Bottom panels** share a maximum width of 940px and a height of up to 384px on desktop or 448px on phone, capped by the viewport. Longer content scrolls inside. Decor shares the width and uses a shorter tray to keep furniture in view.
- **Object markers** give the stove, lantern, window, and optional companion a 44px target. A faint ring brightens on hover or focus, shrinks on press, and glows ochre when active.

## Motion

- The room's values are eased: steady drift passes through, a jump (restart, skip, ±5, a touch, a pause) glides over 1.5s and never overshoots. Moving layers (snow, flames, steam) run at up to 30 fps; a governor lowers resolution and frame rate when a device can't keep up.
- Cards fade and slide in from the top over 200ms. The full panels and the Decor tray slide and fade at the bottom over 200ms in and 150–160ms out. A paused clock breathes (2.4s); a jump in time (±5, Restart, Skip, Start) gives the clock a 360ms settle; Play and Pause cross-fade. The window's sashes, drift and blown-in snow sit behind the room layer, so the lantern, curtains and sill decor stay in front. Tailwind's `translate-*` and `scale-*` use the standalone `translate` and `scale` properties.
- While a focus runs, the header and markers fade to 15% after three quiet seconds; any pointer, key or focus brings them back, and they stay visible while a control inside has keyboard focus.
- Calm motion (Settings) freezes the moving layers; the story still moves. `prefers-reduced-motion` cuts transitions to nothing.

## Components

- **Primary action:** rust pill, 44px tall, 8.5rem wide from 640px; "Start", "Pause" or "Resume" with an icon that never shrinks. Presses scale to 0.97.
- **Tint buttons:** −5 / +5 (accessible names "−5 minutes" / "+5 minutes"), Restart, Skip, check-in answers, Dismiss.
- **Sound chip:** glass, fixed width on desktop, brightening on hover like the nav. Its states are Sound on, Muted, "Tap to resume sound" (ochre ring) and Retry (rust ring). Its accessible name starts with the visible label.
- **Intention line:** a softly bordered field in the bar ("Focus task…") with a Done check; editable at any time, running or not. The tick finishes the task and pulls the next queued one in. When the line is blank but tasks are queued, the slot shows a dashed "Next: <task>" button that brings it up in one tap, so the bar is never blank while tasks exist. The full list opens from the nav's Tasks item.
- **Check-in card:** "How did it go?", the intention, an optional note for the day, and Done / Partly / Not yet. Close or Esc dismisses it. It shares the card with the break ("Break. Leave the desk.") and its suggestion.
- **Note greeting:** "From yesterday" (or a weekday) with the note to tomorrow, shown only at an idle focus with no check-in.
- **Decor** opens a tray with presets and categories for each part of the room, including the companion. The room previews changes live.
- **Full panels** cover Tasks (current task, queue, completed tasks), Sounds (mix and music), Day (history and a note to tomorrow), and Settings (Timer, Session, Alerts).
- **Section tabs** (Sounds: Mix / Music; Settings: Timer / Session / Alerts) are one segmented control (`src/ui/segmented.tsx`) that sits in the sheet's title row, so the body starts with content; on phones under 420px it takes a second line under the title.
- **Switches** on paper are one component (`src/ui/toggle.tsx`): rust when on, a soft halo on hover, and the knob stretching toward its next position while pressed.
- **Sliders** show the pointer over the whole track, lift the thumb with a halo on hover, and grab while dragging.
- **Music link player:** starts with the mix (a running session or the open Sounds panel), then keeps playing when the panel closes and through pauses until you mute, change or clear the link, or it fails. It has its own pause button.

## Do's and Don'ts

**Do**
- Let the room carry state first; text is the precise backup.
- Take every color from the tokens in `nook.css`; keep rust for the one primary action.
- Give every control a fixed slot and a 44px target on touch screens.
- Give every control a pointer cursor, a visible hover change, a focus ring and press feedback; `node scripts/interaction-audit.mjs` checks every control in every view.
- Keep text on glass at `--on-room` with the room shadow, and check contrast against the darkest and lightest moments of the room.

**Don't**
- Don't put a second blur inside glass; use `tint`.
- Don't let the clock, the bar or a card change size as content changes.
- Don't place a card where it can sit under the header's controls.
- Don't use gradients or soft vignettes in the print; light is stepped ink with carved edges.
