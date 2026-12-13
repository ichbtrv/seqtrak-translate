import type { SeqtrakEvent } from './decode'
import { type StepNote, TICKS_PER_STEP } from './pattern'

/** Port of the HTTP server inside the Max for Live bridge device (`bridge/seqtrak-bridge.js`). */
export const BRIDGE_PORT = 7477
export const BRIDGE_URL = `http://127.0.0.1:${BRIDGE_PORT}`

const TICKS_PER_BEAT = 480
const STEP_BEATS = TICKS_PER_STEP / TICKS_PER_BEAT

/** The drum parts (KICK … PERC 2) that sync into one Drum Rack clip. */
export const DRUM_PARTS = [0, 1, 2, 3, 4, 5, 6]

/** Drum Rack pad per drum part, in the General MIDI layout that Ableton's stock kits follow (36 = C1, kick). */
export const DEFAULT_PADS = [36, 38, 39, 42, 46, 45, 50]

export type ClipNote = { pitch: number; start: number; duration: number; velocity: number }

/**
 * One edit of the bridge's clip, in beats: remove the notes that start in [from, from + span) — only at `pitch`
 * when it's given — then add `notes`. `length` is set only by a whole-clip edit, which also picks the clip slot;
 * later edits go to that clip.
 */
export type ClipEdit = { from: number; span: number; pitch?: number; notes: ClipNote[]; length?: number }

/** A drum part's pattern as the bridge sees it: its pad, its steps, and how many steps it loops over. */
export type RackPart = { pitch: number; steps: readonly (StepNote | null)[]; length: number }

const clipNote = (pitch: number, step: number, s: StepNote): ClipNote => ({
  pitch,
  start: Math.max(0, (step * TICKS_PER_STEP + s.microTiming) / TICKS_PER_BEAT),
  duration: Math.max(1, s.gate) / TICKS_PER_BEAT,
  velocity: s.velocity,
})

/** Where a part's step lands in the clip: the part loops on its own length, so a shorter part repeats. */
const occurrences = (step: number, partLength: number, clipLength: number) => {
  const at: number[] = []
  for (let s = step; s < clipLength; s += partLength) at.push(s)
  return at
}

/** The clip is as long as the longest part; shorter parts repeat to fill it. */
export const rackLength = (parts: readonly RackPart[]) => Math.max(16, ...parts.map((p) => p.length))

/**
 * Replaces the whole clip with every drum part on its pad. `previousLength` (steps) is also cleared, so a clip that
 * shrinks keeps no notes hidden past its new end.
 */
export function rackEdit(parts: readonly RackPart[], previousLength = 0): ClipEdit {
  const length = rackLength(parts)
  const notes: ClipNote[] = []
  for (const p of parts) {
    p.steps.slice(0, p.length).forEach((s, i) => {
      if (s) for (const at of occurrences(i, p.length, length)) notes.push(clipNote(p.pitch, at, s))
    })
  }
  return { from: 0, span: Math.max(length, previousLength) * STEP_BEATS, notes, length: length * STEP_BEATS }
}

/**
 * Replaces one step of one part, on its pad only, wherever the step repeats in the clip. Micro timing moves a
 * note up to half a step either way, so a step owns the notes that start within half a step of its grid line.
 */
export function rackStepEdits(part: RackPart, step: number, note: StepNote | null, clipLength: number): ClipEdit[] {
  return occurrences(step, part.length, clipLength).map((at) => {
    const center = at * STEP_BEATS
    const from = Math.max(0, center - STEP_BEATS / 2)
    return { from, span: center + STEP_BEATS / 2 - from, pitch: part.pitch, notes: note ? [clipNote(part.pitch, at, note)] : [] }
  })
}

/**
 * A drum part's note, moved to its Drum Rack pad (channel 1), or null for anything else. The SEQTRAK sends its own
 * sequence as notes too, indistinguishable from pad hits, so while it plays this doubles the synced clip.
 */
export function padMessage(event: SeqtrakEvent, pads: readonly number[]): number[] | null {
  if (event.kind !== 'note' || !DRUM_PARTS.includes(event.part)) return null
  return event.on ? [0x90, pads[event.part], event.velocity] : [0x80, pads[event.part], 0]
}
