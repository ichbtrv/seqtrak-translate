import { TRACKS, type SeqtrakEvent } from './decode'

export type TrackState = {
  activeNotes: number[]
  lastNoteAt: number
  volume: number | null
  pan: number | null
  bankMsb: number | null
  bankLsb: number | null
  program: number | null
  pattern: number | null
  lastControl: { name: string; value: number | null } | null
}

export type LiveState = {
  selectedPart: number | null
  playing: boolean
  bpm: number | null
  clockTicks: number
  lastBeatAt: number | null
  tracks: TrackState[]
}

export const initialState = (): LiveState => ({
  selectedPart: null,
  playing: false,
  bpm: null,
  clockTicks: 0,
  lastBeatAt: null,
  tracks: TRACKS.map(() => ({
    activeNotes: [],
    lastNoteAt: 0,
    volume: null,
    pan: null,
    bankMsb: null,
    bankLsb: null,
    program: null,
    pattern: null,
    lastControl: null,
  })),
})

const CLOCKS_PER_BEAT = 24
const TEMPO_KEY = '30 40 76'

function updateTrack(state: LiveState, part: number, patch: (t: TrackState) => Partial<TrackState>): LiveState {
  const track = state.tracks[part]
  if (!track) return state
  const tracks = state.tracks.slice()
  tracks[part] = { ...track, ...patch(track) }
  return { ...state, tracks }
}

/** Folds one event into the live picture of the machine. `time` is in milliseconds. */
export function reduce(state: LiveState, event: SeqtrakEvent, time: number): LiveState {
  switch (event.kind) {
    case 'note':
      return updateTrack(state, event.part, (t) => ({
        activeNotes: event.on
          ? [...t.activeNotes.filter((n) => n !== event.note), event.note]
          : t.activeNotes.filter((n) => n !== event.note),
        lastNoteAt: event.on ? time : t.lastNoteAt,
      }))
    case 'cc':
      return updateTrack(state, event.part, () => {
        switch (event.cc) {
          case 0: return { bankMsb: event.value }
          case 32: return { bankLsb: event.value }
          case 7: return { volume: event.value, lastControl: { name: event.name, value: event.value } }
          case 10: return { pan: event.value, lastControl: { name: event.name, value: event.value } }
          default: return { lastControl: { name: event.name, value: event.value } }
        }
      })
    case 'program':
      return updateTrack(state, event.part, () => ({ program: event.program }))
    case 'param':
      if (event.key === TEMPO_KEY && event.value !== null) return { ...state, bpm: event.value }
      if (event.part === null || event.value === null) return state
      return updateTrack(state, event.part, () => ({ lastControl: { name: event.name, value: event.value ?? 0 } }))
    case 'partSelected':
      return { ...state, selectedPart: event.part }
    case 'pattern':
      return updateTrack(state, event.part, () => ({ pattern: event.pattern }))
    case 'step':
      return updateTrack(state, event.part, () => ({
        lastControl: { name: `Step ${event.step + 1} ${event.on ? 'on' : 'off'}`, value: event.note },
      }))
    case 'transport':
      return event.state === 'stop'
        ? { ...state, playing: false }
        : { ...state, playing: true, clockTicks: event.state === 'start' ? 0 : state.clockTicks, lastBeatAt: null }
    case 'clock': {
      const clockTicks = state.clockTicks + 1
      if (clockTicks % CLOCKS_PER_BEAT !== 0) return { ...state, clockTicks }
      const bpm = state.lastBeatAt === null ? state.bpm : Math.round(60000 / (time - state.lastBeatAt))
      return { ...state, clockTicks, lastBeatAt: time, bpm }
    }
    case 'unknown':
      return state
  }
}
