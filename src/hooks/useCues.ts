import { useCallback } from "react";

export type CueKind = "transition" | "warning" | "finish";

const PATTERNS: Record<CueKind, number[]> = {
  transition: [140, 90, 140],
  warning: [70],
  finish: [220, 110, 220, 110, 220]
};

const BEEPS: Record<CueKind, { times: number; freq: number }> = {
  transition: { times: 2, freq: 880 },
  warning: { times: 1, freq: 660 },
  finish: { times: 3, freq: 523 }
};

type AudioCtor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;

function audioCtor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const webkit = (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  return window.AudioContext ?? webkit ?? null;
}

/** True when this browser can vibrate. iPhone Safari cannot. */
export function vibrationSupported(): boolean {
  try {
    return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
  } catch {
    return false;
  }
}

/**
 * Create and resume AudioContext inside the Start (or Test) click.
 * Later cues reuse this same context, so iOS stays unlocked.
 */
export function unlockAudio(): void {
  try {
    const Ctor = audioCtor();
    if (!Ctor) return;
    sharedCtx ??= new Ctor();
    if (sharedCtx.state === "suspended") void sharedCtx.resume();
    const buffer = sharedCtx.createBuffer(1, 1, 22050);
    const source = sharedCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(sharedCtx.destination);
    source.start();
  } catch {
    /* audio stays unavailable; the visual cue still runs */
  }
}

function beep(kind: CueKind): void {
  const ctx = sharedCtx;
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") void ctx.resume();
    const { times, freq } = BEEPS[kind];
    for (let i = 0; i < times; i++) {
      const t0 = ctx.currentTime + i * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    }
  } catch {
    /* visual cue remains */
  }
}

export interface CueResult {
  /** No vibration on this phone, so the screen flash is the cue. */
  visual: boolean;
}

export function playCue(kind: CueKind, soundOn: boolean): CueResult {
  let vibrated = false;
  if (vibrationSupported()) {
    try {
      vibrated = navigator.vibrate(PATTERNS[kind]) !== false;
    } catch {
      vibrated = false;
    }
  }
  if (soundOn) beep(kind);
  return { visual: !vibrated };
}

export function useCues(soundOn: boolean) {
  const cue = useCallback((kind: CueKind) => playCue(kind, soundOn), [soundOn]);
  return { cue };
}
