/** One sequenced note on a drum step. `microTiming` is an offset in ticks (-60 to +59); 120 ticks make one step. */
export type StepNote = { note: number; velocity: number; microTiming: number; gate: number }

export const TICKS_PER_STEP = 120

/**
 * How many steps to read and export: whole 16-step pages, at least one. The reported length can't be trusted
 * as a bound: a KICK reporting 1 step was seen holding notes on steps 8 and 16.
 */
export const stepsToRead = (length: number | null) => Math.min(128, Math.max(16, Math.ceil((length ?? 16) / 16) * 16))
const MICRO_TIMING_CENTER = 60

/** Parameter Request (`F0 43 3n …`). The only kind of message this app sends to the SEQTRAK: it reads, never writes. */
export const parameterRequest = (ah: number, am: number, al: number) => [0xf0, 0x43, 0x30, 0x7f, 0x1c, 0x0c, ah, am, al, 0xf7]

export const currentPatternRequest = (part: number) => parameterRequest(0x30, 0x50 | part, 0x0f)
export const patternLengthRequest = (part: number, pattern: number) => parameterRequest(0x30, 0x50 | part, 0x16 + 2 * pattern)
export const stepReadRequest = (part: number, step: number) => parameterRequest(0x70, 0x40 | part, step)

/** The address a request is answered at, as "ah am al". */
export const replyAddress = (request: readonly number[]) =>
  request.slice(6, 9).map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')

/** Step-read reply: note, velocity, retrigger, micro timing, gate MSB, gate LSB — or nothing for an empty step. */
export function parseStepNote(data: readonly number[]): StepNote | null {
  if (data.length !== 6) return null
  const [note, velocity, , micro, gateMsb, gateLsb] = data
  return { note, velocity, microTiming: micro - MICRO_TIMING_CENTER, gate: (gateMsb << 7) | gateLsb }
}

// ---- Standard MIDI File (format 0) ----

const vlq = (n: number) => {
  const bytes = [n & 0x7f]
  while ((n >>= 7) > 0) bytes.unshift((n & 0x7f) | 0x80)
  return bytes
}
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0) & 0x7f)

/**
 * A one-track MIDI file of a step pattern. 480 ticks per quarter note makes one 16th step exactly
 * 120 ticks, the SEQTRAK's own unit, so gate and micro timing carry over without rounding.
 */
export function patternToMidi(steps: readonly (StepNote | null)[], length: number, name: string): Uint8Array<ArrayBuffer> {
  const events: { at: number; data: number[] }[] = []
  steps.slice(0, length).forEach((s, i) => {
    if (!s) return
    const on = Math.max(0, i * TICKS_PER_STEP + s.microTiming)
    events.push({ at: on, data: [0x90, s.note, s.velocity] })
    events.push({ at: on + Math.max(1, s.gate), data: [0x80, s.note, 0] })
  })
  // At equal times, note offs go first so a repeated note retriggers cleanly.
  events.sort((a, b) => a.at - b.at || (a.data[0] === 0x80 ? -1 : 1) - (b.data[0] === 0x80 ? -1 : 1))

  const track: number[] = [0x00, 0xff, 0x03, ...vlq(name.length), ...ascii(name)]
  let now = 0
  for (const e of events) {
    track.push(...vlq(e.at - now), ...e.data)
    now = e.at
  }
  const end = Math.max(now, length * TICKS_PER_STEP)
  track.push(...vlq(end - now), 0xff, 0x2f, 0x00)

  return new Uint8Array([
    ...ascii('MThd'), ...u32(6), 0, 0, 0, 1, 0x01, 0xe0,
    ...ascii('MTrk'), ...u32(track.length), ...track,
  ])
}
