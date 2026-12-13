import { useCallback, useEffect, useRef, useState } from 'react'
import { BRIDGE_URL, type ClipEdit, DEFAULT_PADS, DRUM_PARTS, padMessage, rackEdit, rackLength, rackStepEdits } from '@/core/bridge'
import { decode, describe, isStatus, type SeqtrakEvent } from '@/core/decode'
import { type Mapping, matchFromEvent, translate } from '@/core/mapping'
import { currentPatternRequest, patternLengthRequest, patternToMidi, replyAddress, stepReadRequest, stepsToRead } from '@/core/pattern'
import { initialState, type LiveState, reduce } from '@/core/state'

export type Port = { id: string; name: string }
export type MidiStatus = 'idle' | 'requesting' | 'ready' | 'unsupported' | 'denied'
export type LogEntry = { id: number; time: number; kind: SeqtrakEvent['kind']; text: string; sent: number; status: boolean }

const STORAGE_KEY = 'seqtrak-translate.mappings'
const PADS_KEY = 'seqtrak-translate.pads'
const PAD_OUTPUT_KEY = 'seqtrak-translate.pad-output'
const LOG_SIZE = 200
// About 1 in 10 isolated Parameter Requests is dropped by the SEQTRAK, and a dropped one looks like no reply at all.
const REPLY_TIMEOUT_MS = 250
const ATTEMPTS = 3

export type Reading = { part: number; done: number; total: number } | null
/**
 * The Ableton bridge, while it keeps a Drum Rack clip in step with the drum tracks: whether the last edit reached
 * it, and the drum parts whose pattern couldn't be read (their pads stay empty until they're edited).
 */
export type Sync = { reachable: boolean; missed: number[] } | null

const hex = (bytes: readonly number[]) => bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')

function loadMappings(): Mapping[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as Mapping[]) : []
  } catch {
    return []
  }
}

const knownSteps = (state: LiveState, part: number) => {
  const track = state.tracks[part]
  const length = stepsToRead(track.lengths[track.pattern ?? 0])
  return { length, steps: Array.from({ length }, (_, i) => track.steps[i] ?? null) }
}

function loadPads(): number[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PADS_KEY) ?? 'null')
    return Array.isArray(parsed) && parsed.length === DEFAULT_PADS.length && parsed.every((n) => Number.isInteger(n) && n >= 0 && n <= 127)
      ? parsed
      : DEFAULT_PADS
  } catch {
    return DEFAULT_PADS
  }
}

const rackParts = (state: LiveState, pads: readonly number[]) =>
  DRUM_PARTS.map((part) => ({ pitch: pads[part], ...knownSteps(state, part) }))

const portsOf = (map: MIDIInputMap | MIDIOutputMap): Port[] =>
  [...map.values()].map((p) => ({ id: p.id, name: p.name ?? p.id }))

export function useTranslator() {
  const [status, setStatus] = useState<MidiStatus>(() =>
    typeof navigator.requestMIDIAccess === 'function' ? 'idle' : 'unsupported',
  )
  const [access, setAccess] = useState<MIDIAccess | null>(null)
  const [inputs, setInputs] = useState<Port[]>([])
  const [outputs, setOutputs] = useState<Port[]>([])
  const [inputId, setInputId] = useState<string | null>(null)
  const [mappings, setMappings] = useState<Mapping[]>(loadMappings)
  const [learning, setLearning] = useState<string | null>(null)
  const [reading, setReading] = useState<Reading>(null)
  /** Replies we are waiting for, by "ah am al". */
  const pending = useRef(new Map<string, () => void>())
  const [sync, setSync] = useState<Sync>(null)
  const syncing = useRef(false)
  /** Length in steps of the clip the bridge holds; step edits repeat across it. */
  const clipLength = useRef(0)
  const [pads, setPads] = useState<number[]>(loadPads)
  const padsRef = useRef(pads)
  /** Where live drum notes go, moved to their Drum Rack pads; null is off. */
  const [padOutput, setPadOutput] = useState<string | null>(() => localStorage.getItem(PAD_OUTPUT_KEY))
  const padOutputRef = useRef(padOutput)
  const bridgeQueue = useRef(Promise.resolve())
  const readingRef = useRef(false)
  const resync = useRef<(part: number) => Promise<void>>(async () => {})

  // The MIDI callback reads and writes these refs directly; React state is a once-per-frame snapshot.
  const live = useRef<LiveState>(initialState())
  const log = useRef<LogEntry[]>([])
  const fired = useRef<Record<string, number>>({})
  const clockCount = useRef(0)
  const nextLogId = useRef(0)
  const mappingsRef = useRef(mappings)
  const learningRef = useRef(learning)
  const dirty = useRef(false)
  const [frame, setFrame] = useState(() => ({ live: initialState(), log: [] as LogEntry[], fired: {} as Record<string, number>, clocks: 0 }))

  useEffect(() => {
    mappingsRef.current = mappings
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mappings))
  }, [mappings])
  useEffect(() => { learningRef.current = learning }, [learning])

  /** Edits go out one after another, so two quick presses of one step can't arrive in the wrong order. */
  const sendToBridge = useCallback((edit: ClipEdit) => {
    bridgeQueue.current = bridgeQueue.current.then(async () => {
      const reachable = await fetch(BRIDGE_URL, { method: 'POST', body: JSON.stringify(edit) }).then((r) => r.ok, () => false)
      setSync((s) => (s && s.reachable !== reachable ? { ...s, reachable } : s))
    })
  }, [])

  const connect = useCallback(async () => {
    setStatus('requesting')
    try {
      const midi = await navigator.requestMIDIAccess({ sysex: true })
      const refresh = () => {
        const ins = portsOf(midi.inputs)
        setInputs(ins)
        setOutputs(portsOf(midi.outputs))
        setInputId((current) =>
          current && ins.some((p) => p.id === current)
            ? current
            : ins.find((p) => /seqtrak/i.test(p.name))?.id ?? null,
        )
      }
      midi.onstatechange = refresh
      refresh()
      setAccess(midi)
      setStatus('ready')
    } catch {
      setStatus('denied')
    }
  }, [])

  useEffect(() => {
    const input = inputId ? access?.inputs.get(inputId) : undefined
    if (!access || !input) return
    input.onmidimessage = (msg) => {
      if (!msg.data) return
      const raw = [...msg.data]
      if (raw[0] === 0xf0 && raw.length >= 10) {
        const address = hex(raw.slice(6, 9))
        pending.current.get(address)?.()
        pending.current.delete(address)
      }
      const event = decode(raw)
      if (!event) return
      const time = msg.timeStamp

      const before = event.kind === 'pattern' ? live.current.tracks[event.part].pattern : null
      live.current = reduce(live.current, event, time)
      if (syncing.current && clipLength.current && event.kind === 'step' && DRUM_PARTS.includes(event.part)) {
        const part = rackParts(live.current, padsRef.current)[event.part]
        for (const edit of rackStepEdits(part, event.step, part.steps[event.step] ?? null, clipLength.current)) sendToBridge(edit)
      }
      // Our own pattern read also answers at 30 5p 0F, so only a real change from a known pattern counts.
      if (syncing.current && event.kind === 'pattern' && DRUM_PARTS.includes(event.part) && before !== null && before !== event.pattern && !readingRef.current) void resync.current(event.part)
      const out = translate(event, raw, mappingsRef.current)
      for (const o of out) access.outputs.get(o.output)?.send(o.data)
      const padTo = padOutputRef.current
      const pad = padTo && padMessage(event, padsRef.current)
      if (padTo && pad) access.outputs.get(padTo)?.send(pad)
      if (out.length) {
        const firedNow = { ...fired.current }
        for (const o of out) firedNow[o.mappingId] = time
        fired.current = firedNow
      }

      const learnId = learningRef.current
      const learned = learnId && event.kind !== 'clock' ? matchFromEvent(event) : null
      if (learnId && learned) {
        setMappings((ms) => ms.map((m) => (m.id === learnId ? { ...m, match: learned } : m)))
        setLearning(null)
      }

      if (event.kind === 'clock') clockCount.current++
      // Step-read replies would flood the monitor during a pattern read; the pattern view shows them instead.
      else if (event.kind !== 'stepRead') log.current = [{ id: nextLogId.current++, time, kind: event.kind, text: describe(event), sent: out.length, status: isStatus(event) }, ...log.current].slice(0, LOG_SIZE)
      dirty.current = true
    }
    return () => { input.onmidimessage = null }
  }, [access, inputId, sendToBridge])

  useEffect(() => {
    let raf = 0
    const tick = () => {
      if (dirty.current) {
        dirty.current = false
        setFrame({ live: live.current, log: log.current, fired: fired.current, clocks: clockCount.current })
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  /** Reads the track's current pattern into live state. Sends Parameter Requests only, which never change the SEQTRAK. */
  const readPattern = useCallback(async (part: number) => {
    const input = inputId ? access?.inputs.get(inputId) : undefined
    const output = access && [...access.outputs.values()].find((o) => o.name === input?.name)
    if (!output) return false

    const request = async (message: number[]) => {
      const address = replyAddress(message)
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const answered = await new Promise<boolean>((resolve) => {
          const timer = setTimeout(() => { pending.current.delete(address); resolve(false) }, REPLY_TIMEOUT_MS)
          pending.current.set(address, () => { clearTimeout(timer); resolve(true) })
          output.send(message)
        })
        if (answered) return true
      }
      return false
    }

    setReading({ part, done: 0, total: 0 })
    readingRef.current = true
    try {
      if (!(await request(currentPatternRequest(part)))) return false
      const pattern = live.current.tracks[part].pattern ?? 0
      await request(patternLengthRequest(part, pattern))
      const total = stepsToRead(live.current.tracks[part].lengths[pattern])
      for (let step = 0; step < total; step++) {
        setReading({ part, done: step, total })
        // A step that never answers stays unknown rather than being taken for empty.
        await request(stepReadRequest(part, step))
      }
      return true
    } finally {
      readingRef.current = false
      setReading(null)
    }
  }, [access, inputId])

  const exportMidi = useCallback((part: number, name: string) => {
    const track = live.current.tracks[part]
    const { steps, length } = knownSteps(live.current, part)
    const url = URL.createObjectURL(new Blob([patternToMidi(steps, length, name)], { type: 'audio/midi' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name.toLowerCase().replace(/\W+/g, '-')}-pattern-${(track.pattern ?? 0) + 1}.mid` })
    a.click()
    URL.revokeObjectURL(url)
  }, [])

  const sendRack = useCallback(() => {
    const parts = rackParts(live.current, padsRef.current)
    const previous = clipLength.current
    clipLength.current = rackLength(parts)
    sendToBridge(rackEdit(parts, previous))
  }, [sendToBridge])

  /**
   * Reads every drum track, writes them into one Drum Rack clip (each on its pad), then keeps the clip in step with
   * step presses and pattern changes.
   */
  const startSync = useCallback(async () => {
    syncing.current = true
    clipLength.current = 0
    setSync({ reachable: true, missed: [] })
    // A busy SEQTRAK drops more replies; a track that doesn't answer is skipped and tried once more at the end.
    let missed: number[] = []
    for (const part of DRUM_PARTS) {
      if (!(await readPattern(part))) missed.push(part)
      if (!syncing.current) return false
    }
    const retry = missed
    missed = []
    for (const part of retry) {
      if (!(await readPattern(part))) missed.push(part)
      if (!syncing.current) return false
    }
    if (missed.length === DRUM_PARTS.length) return false
    setSync((s) => s && { ...s, missed })
    sendRack()
    return true
  }, [readPattern, sendRack])

  useEffect(() => {
    resync.current = async (part) => { if (await readPattern(part)) sendRack() }
  }, [readPattern, sendRack])

  useEffect(() => {
    padsRef.current = pads
    localStorage.setItem(PADS_KEY, JSON.stringify(pads))
    if (syncing.current && clipLength.current) sendRack()
  }, [pads, sendRack])

  useEffect(() => {
    padOutputRef.current = padOutput
    if (padOutput) localStorage.setItem(PAD_OUTPUT_KEY, padOutput)
    else localStorage.removeItem(PAD_OUTPUT_KEY)
  }, [padOutput])

  const stopSync = useCallback(() => {
    syncing.current = false
    setSync(null)
  }, [])

  const addMapping = useCallback(() => {
    setMappings((ms) => [...ms, {
      id: crypto.randomUUID(),
      name: 'New mapping',
      enabled: true,
      match: { kind: 'note', part: null },
      action: { kind: 'forward', channel: null },
      output: null,
    }])
  }, [])

  return {
    status, addMapping, connect, inputs, outputs, inputId, setInputId,
    mappings, setMappings, learning, setLearning,
    reading, readPattern, exportMidi, sync, startSync, stopSync, pads, setPads, padOutput, setPadOutput,
    ...frame,
  }
}
