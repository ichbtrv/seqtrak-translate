import { isStatus, type SeqtrakEvent } from './decode'

/** `part: null` matches any part. */
export type Match =
  | { kind: 'note'; part: number | null }
  | { kind: 'cc'; part: number | null; cc: number }
  | { kind: 'param'; key: string; part: number | null }
  | { kind: 'program'; part: number | null }
  | { kind: 'pattern'; part: number | null }
  /** Every press of a step button, whether it turns the step on or off. `step` is 0-based; null matches any. */
  | { kind: 'step'; part: number | null; step: number | null }
  | { kind: 'partSelected' }
  | { kind: 'transport' }

/** Channels are 1-16. `forward` with `channel: null` keeps the original channel. */
export type Action =
  | { kind: 'forward'; channel: number | null }
  | { kind: 'cc'; channel: number; cc: number }
  | { kind: 'program'; channel: number }
  /** Note on then note off. Velocity comes from the event when it has one. */
  | { kind: 'note'; channel: number; note: number }

export type Mapping = {
  id: string
  name: string
  enabled: boolean
  match: Match
  action: Action
  output: string | null
}

export type OutMessage = { mappingId: string; output: string; data: number[] }

const partMatches = (want: number | null, got: number | null) => want === null || want === got

export function matches(match: Match, event: SeqtrakEvent): boolean {
  switch (match.kind) {
    case 'note': return event.kind === 'note' && partMatches(match.part, event.part)
    case 'cc': return event.kind === 'cc' && event.cc === match.cc && partMatches(match.part, event.part)
    case 'param': return event.kind === 'param' && event.key === match.key && partMatches(match.part, event.part)
    case 'program': return event.kind === 'program' && partMatches(match.part, event.part)
    case 'pattern': return event.kind === 'pattern' && partMatches(match.part, event.part)
    case 'step': return event.kind === 'step' && partMatches(match.part, event.part) && partMatches(match.step, event.step)
    case 'partSelected': return event.kind === 'partSelected'
    case 'transport': return event.kind === 'transport' || event.kind === 'clock'
  }
}

/** The single 0-127 value an event carries, if it has one. */
export function eventValue(event: SeqtrakEvent): number | null {
  const clamp = (n: number) => Math.max(0, Math.min(127, n))
  switch (event.kind) {
    case 'note': return event.velocity
    case 'cc': return event.value
    case 'program': return event.program
    case 'param': return event.value === null ? null : clamp(event.value)
    case 'partSelected': return event.part
    case 'pattern': return event.pattern
    case 'step': return event.velocity
    default: return null
  }
}

const ch = (channel: number) => (channel - 1) & 0x0f

function act(action: Action, event: SeqtrakEvent, raw: readonly number[]): number[][] {
  switch (action.kind) {
    case 'forward': {
      const status = raw[0]
      const isChannelVoice = status !== undefined && status >= 0x80 && status < 0xf0
      if (!isChannelVoice || action.channel === null) return [[...raw]]
      return [[(status & 0xf0) | ch(action.channel), ...raw.slice(1)]]
    }
    case 'cc': {
      const value = eventValue(event)
      return value === null ? [] : [[0xb0 | ch(action.channel), action.cc & 0x7f, value]]
    }
    case 'program': {
      const value = eventValue(event)
      return value === null ? [] : [[0xc0 | ch(action.channel), value]]
    }
    case 'note': {
      // Velocity 0 would read as note off, so events without a usable value play at 100.
      const velocity = eventValue(event) || 100
      const note = action.note & 0x7f
      return [[0x90 | ch(action.channel), note, velocity], [0x80 | ch(action.channel), note, 0]]
    }
  }
}

export function translate(event: SeqtrakEvent, raw: readonly number[], mappings: readonly Mapping[]): OutMessage[] {
  const out: OutMessage[] = []
  for (const m of mappings) {
    if (!m.enabled || m.output === null || !matches(m.match, event)) continue
    for (const data of act(m.action, event, raw)) out.push({ mappingId: m.id, output: m.output, data })
  }
  return out
}

/** The most specific match for an event, used by "learn". */
export function matchFromEvent(event: SeqtrakEvent): Match | null {
  if (isStatus(event)) return null
  switch (event.kind) {
    case 'note': return { kind: 'note', part: event.part }
    case 'cc': return { kind: 'cc', part: event.part, cc: event.cc }
    case 'param': return { kind: 'param', key: event.key, part: event.part }
    case 'program': return { kind: 'program', part: event.part }
    case 'pattern': return { kind: 'pattern', part: event.part }
    // Step buttons edit whichever track is selected, so a learned press means this button on any track.
    case 'step': return { kind: 'step', part: null, step: event.step }
    case 'partSelected': return { kind: 'partSelected' }
    case 'transport':
    case 'clock': return { kind: 'transport' }
    // Replies to the app's own step reads are not interactions.
    case 'stepRead':
    case 'unknown': return null
  }
}
