import { useCallback, useEffect, useRef, useState } from 'react'
import { BRIDGE_URL, type ClipEdit, patternEdit, stepEdit } from '@/core/bridge'
import { decode, describe, isStatus, type SeqtrakEvent } from '@/core/decode'
import { type Mapping, matchFromEvent, translate } from '@/core/mapping'
import { currentPatternRequest, patternLengthRequest, patternToMidi, replyAddress, stepReadRequest, stepsToRead } from '@/core/pattern'
import { initialState, type LiveState, reduce } from '@/core/state'

export type Port = { id: string; name: string }
export type MidiStatus = 'idle' | 'requesting' | 'ready' | 'unsupported' | 'denied'
export type LogEntry = { id: number; time: number; kind: SeqtrakEvent['kind']; text: string; sent: number; status: boolean }

const STORAGE_KEY = 'seqtrak-translate.mappings'
const LOG_SIZE = 200
// About 1 in 10 isolated Parameter Requests is dropped by the SEQTRAK, and a dropped one looks like no reply at all.
const REPLY_TIMEOUT_MS = 250
const ATTEMPTS = 3

export type Reading = { part: number; done: number; total: number } | null
/** The Ableton bridge: which drum part's clip it keeps in step, and whether the last edit reached it. */
export type Sync = { part: number; reachable: boolean } | null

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
  const syncPart = useRef<number | null>(null)
  const bridgeQueue = useRef(Promise.resolve())
  const readingRef = useRef(false)
  const resync = useRef<(part: number) => void>(() => {})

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
      if (event.kind === 'step' && event.part === syncPart.current) sendToBridge(stepEdit(event.step, live.current.tracks[event.part].steps[event.step] ?? null))
      // Our own pattern read also answers at 30 5p 0F, so only a real change from a known pattern counts.
      if (event.kind === 'pattern' && event.part === syncPart.current && before !== null && before !== event.pattern && !readingRef.current) resync.current(event.part)
      const out = translate(event, raw, mappingsRef.current)
      for (const o of out) access.outputs.get(o.output)?.send(o.data)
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

  /** Reads the part's pattern, writes it to the bridge's clip, then keeps that clip in step with presses and pattern changes. */
  const startSync = useCallback(async (part: number) => {
    syncPart.current = part
    setSync({ part, reachable: true })
    if (!(await readPattern(part)) || syncPart.current !== part) return false
    const { steps, length } = knownSteps(live.current, part)
    sendToBridge(patternEdit(steps, length))
    return true
  }, [readPattern, sendToBridge])
  useEffect(() => { resync.current = (part) => void startSync(part) }, [startSync])

  const stopSync = useCallback(() => {
    syncPart.current = null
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
    reading, readPattern, exportMidi, sync, startSync, stopSync,
    ...frame,
  }
}
