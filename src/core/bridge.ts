import { type StepNote, TICKS_PER_STEP } from './pattern'

/** Port of the HTTP server inside the Max for Live bridge device (`bridge/seqtrak-bridge.js`). */
export const BRIDGE_PORT = 7477
export const BRIDGE_URL = `http://127.0.0.1:${BRIDGE_PORT}`

const TICKS_PER_BEAT = 480
const STEP_BEATS = TICKS_PER_STEP / TICKS_PER_BEAT

export type ClipNote = { pitch: number; start: number; duration: number; velocity: number }

/**
 * One edit of the bridge's clip, in beats: remove the notes that start in [from, from + span), then add `notes`.
 * `length` (beats) is set only by a whole-pattern edit, which also picks the clip slot; step edits go to that clip.
 */
export type ClipEdit = { from: number; span: number; notes: ClipNote[]; length?: number }

const clipNote = (step: number, s: StepNote): ClipNote => ({
  pitch: s.note,
  start: Math.max(0, (step * TICKS_PER_STEP + s.microTiming) / TICKS_PER_BEAT),
  duration: Math.max(1, s.gate) / TICKS_PER_BEAT,
  velocity: s.velocity,
})

/** Replaces the whole clip with a pattern of `length` steps. */
export function patternEdit(steps: readonly (StepNote | null)[], length: number): ClipEdit {
  const notes: ClipNote[] = []
  steps.slice(0, length).forEach((s, i) => { if (s) notes.push(clipNote(i, s)) })
  return { from: 0, span: length * STEP_BEATS, notes, length: length * STEP_BEATS }
}

/**
 * Replaces one step. Micro timing moves a note up to half a step either way, so the step owns the notes that
 * start within half a step of its grid line.
 */
export function stepEdit(step: number, note: StepNote | null): ClipEdit {
  const center = step * STEP_BEATS
  const from = Math.max(0, center - STEP_BEATS / 2)
  return { from, span: center + STEP_BEATS / 2 - from, notes: note ? [clipNote(step, note)] : [] }
}
