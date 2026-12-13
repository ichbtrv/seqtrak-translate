import { parseStepNote, type StepNote } from './pattern'
import { CC_NAMES, PARAMETERS } from './tables.generated'

export const TRACKS = [
  'KICK', 'SNARE', 'CLAP', 'HAT 1', 'HAT 2', 'PERC 1', 'PERC 2', 'SYNTH 1', 'SYNTH 2', 'DX', 'SAMPLER',
] as const

export type SeqtrakEvent =
  | { kind: 'note'; part: number; note: number; velocity: number; on: boolean }
  | { kind: 'cc'; part: number; cc: number; value: number; name: string }
  | { kind: 'program'; part: number; program: number }
  | { kind: 'param'; key: string; name: string; block: string; part: number | null; value: number | null; data: number[] }
  | { kind: 'partSelected'; part: number }
  | { kind: 'pattern'; part: number; pattern: number }
  | { kind: 'step'; part: number; step: number; on: boolean; note: number | null; velocity: number | null; gate: number | null }
  /** Reply to a step read: what is on that step right now. */
  | { kind: 'stepRead'; part: number; step: number; note: StepNote | null }
  | { kind: 'transport'; state: 'start' | 'continue' | 'stop' }
  | { kind: 'clock' }
  | { kind: 'unknown'; data: number[] }

const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0')

export const formatBytes = (data: readonly number[]) => data.map(hex).join(' ')

function lookupParam(ah: number, am: number, al: number) {
  const exact = `${hex(ah)} ${hex(am)} ${hex(al)}`
  const hit = PARAMETERS[exact]
  if (hit) return { key: exact, part: null, entry: hit }
  const perPart = `${hex(ah)} ${(am >> 4).toString(16).toUpperCase()}p ${hex(al)}`
  const partHit = PARAMETERS[perPart]
  if (partHit) return { key: perPart, part: am & 0x0f, entry: partHit }
  return { key: exact, part: null, entry: null }
}

// Multi-byte values are 7 bits per byte, big-endian. Strings and blobs have no single value.
function foldValue(data: number[], size: number) {
  if (data.length === 0 || data.length > 4 || data.length !== size) return null
  return data.reduce((acc, b) => (acc << 7) | b, 0)
}

function decodeSysex(data: number[]): SeqtrakEvent {
  // Parameter Change: F0 43 1n 7F 1C 0C ah am al dd… F7. The device number nibble is ignored.
  const isParamChange =
    data.length >= 10 && data[1] === 0x43 && (data[2] & 0xf0) === 0x10 &&
    data[3] === 0x7f && data[4] === 0x1c && data[5] === 0x0c
  if (!isParamChange) return { kind: 'unknown', data }

  const [ah, am, al] = [data[6], data[7], data[8]]
  const payload = data.slice(9, -1)

  // Step toggles on the front panel: 70 0p 00 adds a note (step, note, velocity, gate MSB, gate LSB), 70 2p 00 removes one (step).
  if (ah === 0x70 && al === 0x00 && (am & 0x0f) <= 10) {
    const part = am & 0x0f
    if (am >> 4 === 0 && payload.length === 5)
      return { kind: 'step', part, step: payload[0], on: true, note: payload[1], velocity: payload[2], gate: (payload[3] << 7) | payload[4] }
    if (am >> 4 === 2 && payload.length === 1) return { kind: 'step', part, step: payload[0], on: false, note: null, velocity: null, gate: null }
  }
  // Step read replies: 70 4p ss, six bytes of note info or none for an empty step.
  if (ah === 0x70 && am >> 4 === 4 && (am & 0x0f) <= 10 && (payload.length === 6 || payload.length === 0)) {
    return { kind: 'stepRead', part: am & 0x0f, step: al, note: parseStepNote(payload) }
  }
  const { key, part, entry } = lookupParam(ah, am, al)

  if (key === '01 10 27' && payload.length === 1) return { kind: 'partSelected', part: payload[0] }
  if (key === '30 5p 0F' && part !== null && payload.length === 1) return { kind: 'pattern', part, pattern: payload[0] }

  return {
    kind: 'param',
    key,
    name: entry?.[0] ?? 'Unknown parameter',
    block: entry?.[1] ?? '',
    part,
    value: foldValue(payload, entry?.[2] ?? payload.length),
    data: payload,
  }
}

/** Decodes one complete MIDI message. Returns null only for active sensing, which carries no interaction. */
export function decode(data: readonly number[]): SeqtrakEvent | null {
  const bytes = [...data]
  const status = bytes[0]
  if (status === undefined) return null

  switch (status) {
    case 0xf0: return decodeSysex(bytes)
    case 0xf8: return { kind: 'clock' }
    case 0xfa: return { kind: 'transport', state: 'start' }
    case 0xfb: return { kind: 'transport', state: 'continue' }
    case 0xfc: return { kind: 'transport', state: 'stop' }
    case 0xfe: return null
  }

  // Channel = part + 1, so the status nibble is the part number.
  const part = status & 0x0f
  switch (status & 0xf0) {
    case 0x90: return { kind: 'note', part, note: bytes[1], velocity: bytes[2], on: bytes[2] > 0 }
    case 0x80: return { kind: 'note', part, note: bytes[1], velocity: bytes[2], on: false }
    case 0xb0: return { kind: 'cc', part, cc: bytes[1], value: bytes[2], name: CC_NAMES[bytes[1]] ?? `CC ${bytes[1]}` }
    case 0xc0: return { kind: 'program', part, program: bytes[1] }
  }
  return { kind: 'unknown', data: bytes }
}

// Panel-state announcements the SEQTRAK sends in bursts alongside real gestures (knob modes, the FX LED page).
const STATUS_KEYS = new Set(['01 10 2D', '01 1p 39', '01 10 2E'])

/** True for status chatter: real, but not an interaction worth learning or showing by default. */
export const isStatus = (event: SeqtrakEvent) => event.kind === 'param' && STATUS_KEYS.has(event.key)

const trackName = (part: number | null) => (part === null ? 'global' : TRACKS[part] ?? `part ${part}`)

export function describe(event: SeqtrakEvent): string {
  switch (event.kind) {
    case 'note': return `${trackName(event.part)} note ${event.on ? 'on' : 'off'} ${event.note} vel ${event.velocity}`
    case 'cc': return `${trackName(event.part)} ${event.name} = ${event.value}`
    case 'program': return `${trackName(event.part)} program ${event.program}`
    case 'param': return `${event.part === null ? '' : trackName(event.part) + ' '}${event.name} [${event.key}] = ${event.value ?? formatBytes(event.data)}`
    case 'partSelected': return `selected ${trackName(event.part)}`
    case 'pattern': return `${trackName(event.part)} pattern ${event.pattern + 1}`
    case 'step': return `${trackName(event.part)} step ${event.step + 1} ${event.on ? `on, note ${event.note} vel ${event.velocity}` : 'off'}`
    case 'stepRead': return `${trackName(event.part)} step ${event.step + 1} read: ${event.note ? `note ${event.note.note} vel ${event.note.velocity}` : 'empty'}`
    case 'transport': return `transport ${event.state}`
    case 'clock': return 'clock'
    case 'unknown': return `unknown ${formatBytes(event.data)}`
  }
}
