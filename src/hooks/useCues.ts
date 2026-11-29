import { useCallback } from "react";

export type CueKind = "transition" | "warning" | "finish";

const PATTERNS: Record<CueKind, number[]> = {
  warning: [700],
  transition: [420, 200, 420],
  finish: [480, 180, 480, 180, 480]
};

/** Same slow 1 / 2 / 3 pattern, loud enough to catch from across a room. */
const BEEPS: Record<CueKind, { times: number; freq: number; gap: number; dur: number }> = {
  warning: { times: 1, freq: 494, gap: 0.8, dur: 0.62 },
  transition: { times: 2, freq: 587, gap: 0.8, dur: 0.5 },
  finish: { times: 3, freq: 392, gap: 0.8, dur: 0.55 }
};

/** How long one cue sounds, in seconds. */
export function cueSpan(kind: CueKind): number {
  const { times, gap, dur } = BEEPS[kind];
  return times <= 1 ? dur : (times - 1) * gap + dur;
}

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
    const { times, freq, gap, dur } = BEEPS[kind];
    for (let i = 0; i < times; i++) {
      const t0 = ctx.currentTime + i * gap;
      const body = ctx.createOscillator();
      const edge = ctx.createOscillator();
      const edgeGain = ctx.createGain();
      const gain = ctx.createGain();
      body.type = "triangle";
      edge.type = "sine";
      body.frequency.setValueAtTime(freq, t0);
      edge.frequency.setValueAtTime(freq * 2, t0);
      edgeGain.gain.setValueAtTime(0.28, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.62, t0 + 0.05);
      gain.gain.setValueAtTime(0.62, t0 + dur * 0.62);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      body.connect(gain);
      edge.connect(edgeGain).connect(gain);
      gain.connect(ctx.destination);
      body.start(t0);
      edge.start(t0);
      body.stop(t0 + dur + 0.02);
      edge.stop(t0 + dur + 0.02);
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
