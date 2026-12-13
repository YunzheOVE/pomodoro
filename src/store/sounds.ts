"use client";

import { useSyncExternalStore } from "react";
import { migrateSounds } from "@/core/migrate";
import { DEFAULT_SOUNDS, KEYS, isObj, type Session, type Settings, type SoundId, type Sounds } from "@/core/schema";
import type { RoomId } from "@/core/room-alias";
import { ROOMS } from "@/rooms/index";
import { SoundEngine } from "@/audio/engine";
import { fallbackStory, soundGains } from "@/audio/curves";
import { unit } from "@/audio/mix";
import { cabinSound } from "@/audio/rooms/cabin";
import { greenhouseSound } from "@/audio/rooms/greenhouse";
import { studySound } from "@/audio/rooms/study";
import type { AudioStatus, RoomSound } from "@/audio/types";
import { embedUrl } from "@/lib/music-link";
import { currentRoom, keyStore, sessionStore, useStore } from "./nook";

export const soundsStore = keyStore<Sounds>(
  KEYS.sounds,
  (value) => isObj(value) && value.v === 2 ? migrateSounds(value) : null,
  () => DEFAULT_SOUNDS,
);
export const useSounds = () => useStore(soundsStore);

function visitStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(value, next)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const muteStore = visitStore(false);
export const useMuted = () => useSyncExternalStore(muteStore.subscribe, muteStore.get, () => false);
export const audioStatusStore = visitStore<AudioStatus>("locked");
export const useAudioStatus = () => useSyncExternalStore(audioStatusStore.subscribe, audioStatusStore.get, () => "locked" as AudioStatus);

type LoadState = { failed: (SoundId | "link")[]; file: { name: string; ok: boolean } | null };
const emptyLoad: LoadState = { failed: [], file: null };
const loadState = visitStore(emptyLoad);
export const useLoadState = (): LoadState => useSyncExternalStore(loadState.subscribe, loadState.get, () => emptyLoad);

type MusicEmbed = { src: string | null; revision: number; enabled: boolean };
const emptyEmbed: MusicEmbed = { src: null, revision: 0, enabled: false };
const musicEmbed = visitStore(emptyEmbed);
export const useMusicEmbed = () => useSyncExternalStore(musicEmbed.subscribe, musicEmbed.get, () => emptyEmbed);
export const reportLinkFailure = (src: string) => {
  if (src === musicEmbed.get().src) markFailed("link", true);
};

const roomSounds = { cabin: cabinSound, greenhouse: greenhouseSound, study: studySound };
export const roomSound = (room: RoomId): RoomSound => roomSounds[room];

type SoundInput = {
  session: Session;
  settings: Settings;
  room: RoomId;
  objects: Record<string, boolean>;
  muted: boolean;
  now: number;
  preview: boolean;
};

let lastInput: SoundInput | null = null;
let file: File | null = null;
let contextStatus: AudioStatus = "locked";
/** The link whose player has started this visit (see refresh). */
let linkStarted: string | null = null;

function markFailed(id: SoundId | "link", failed: boolean) {
  const previous = loadState.get();
  if (failed === previous.failed.includes(id)) return;
  loadState.set({
    ...previous,
    failed: failed ? [...previous.failed, id] : previous.failed.filter((x) => x !== id),
  });
}

function publishStatus() {
  audioStatusStore.set(muteStore.get() ? "muted" : contextStatus);
}

const engine = new SoundEngine((status) => {
  contextStatus = status;
  publishStatus();
  refresh();
}, (id, ok) => {
  if (id === "file") {
    loadState.set({ ...loadState.get(), file: file && { name: file.name, ok } });
  } else {
    markFailed(id, !ok);
  }
});

function refresh() {
  if (!lastInput) return;
  const { room, session, now, muted } = lastInput;
  const sounds = soundsStore.get();
  const definition = ROOMS[room];
  const objects = { ...Object.fromEntries(definition?.objects.map(({ id, initial }) => [id, initial]) ?? []), ...lastInput.objects };
  const { audible, gains } = soundGains({
    room: roomSound(room),
    session,
    now,
    sounds,
    objects,
    story: definition?.story ?? fallbackStory,
    hasFile: file !== null,
    preview: lastInput.preview,
  });
  const quiet = muted || muteStore.get();
  engine.setMix(audible && !quiet ? sounds.master : 0, gains, sounds.musicTrack, file);

  const previous = musicEmbed.get();
  const src = /^https?:\/\//i.test(sounds.musicLink.trim()) ? embedUrl(sounds.musicLink) : null;
  // The link's player starts with the mix (a running session, or the panel open), but once it
  // has started it keeps playing when the panel closes or the timer idles or pauses: it is music
  // you chose, it has its own pause button, and unmounting it would restart the track from the
  // top. Mute, a new or cleared link, or a failure stops it.
  if (src !== linkStarted) linkStarted = null;
  if (src && audible && !quiet && contextStatus === "playing") linkStarted = src;
  const enabled = Boolean(src && linkStarted === src && !quiet && contextStatus === "playing");
  if (previous.src !== src || previous.enabled !== enabled) {
    if (previous.src !== src) markFailed("link", false);
    musicEmbed.set({ ...previous, src, enabled });
  }
}

export function syncSound(input: SoundInput): void {
  if (!lastInput) {
    soundsStore.subscribe(refresh);
    muteStore.subscribe(() => {
      publishStatus();
      refresh();
    });
    // The frozen timer dispatches synchronously inside Start and Space. Use that
    // gesture to unlock audio before the host's effect receives the new session.
    sessionStore.subscribe(() => {
      const session = sessionStore.get();
      const previous = lastInput!.session;
      lastInput = { ...lastInput!, session, now: Date.now() };
      if (session.status === "running" && previous.status !== "running" && navigator.userActivation?.isActive && contextStatus === "locked") {
        resumeAudio();
      }
      refresh();
    });
  }
  const changedRoom = lastInput && lastInput.room !== input.room;
  const openingPreview = input.preview && !lastInput?.preview;
  lastInput = input;
  if (openingPreview && contextStatus === "locked" && navigator.userActivation?.isActive) resumeAudio();
  if (changedRoom) applyPreset("default");
  else refresh();
}

const edit = (f: (s: Sounds) => Sounds) => soundsStore.set(f(soundsStore.get()));
export const setMaster = (v: number) => edit((s) => ({ ...s, master: unit(v) }));
export const setLevel = (id: SoundId, v: number) => edit((s) => ({ ...s, levels: { ...s.levels, [id]: unit(v) } }));
export const toggleChannel = (id: SoundId) => edit((s) => ({
  ...s,
  levels: s.levels[id] > 0 ? s.levels : { ...s.levels, [id]: roomSound(lastInput?.room ?? currentRoom()).presets[0].levels[id] ?? .35 },
  off: s.off.includes(id) ? s.off.filter((x) => x !== id) : s.levels[id] > 0 ? [...s.off, id] : s.off,
}));

export function applyPreset(presetId: string) {
  const room = roomSound(lastInput?.room ?? currentRoom());
  const preset = room.presets.find((item) => item.id === presetId);
  if (!preset) return;
  edit((s) => {
    const levels = { ...s.levels };
    for (const { id } of room.channels) levels[id] = preset.levels[id] ?? 0;
    return { ...s, levels, off: s.off.filter((id) => !room.channels.some((ch) => ch.id === id)) };
  });
}

export const setPauseOnBreak = (v: boolean) => edit((s) => ({ ...s, pauseOnBreak: v }));
export const setMusicTrack = (id: Sounds["musicTrack"]) => {
  markFailed("lofi", false);
  edit((s) => ({ ...s, musicTrack: id, levels: { ...s.levels, lofi: s.levels.lofi || .3 }, off: s.off.filter((ch) => ch !== "lofi") }));
};
export const setMusicLink = (url: string) => edit((s) => ({ ...s, musicLink: url.slice(0, 2000) }));
export const resumeAudio = () => engine.resume();
export const getMasterMeter = () => engine.getMasterMeter();

export function setCustomFile(next: File | null) {
  file = next;
  loadState.set({ ...loadState.get(), file: null });
  if (file) resumeAudio();
  refresh();
}

export function retryChannel(id: SoundId | "link") {
  if (id === "link") {
    markFailed(id, false);
    const previous = musicEmbed.get();
    musicEmbed.set({ ...previous, revision: previous.revision + 1 });
  } else {
    engine.retry(id);
  }
}
