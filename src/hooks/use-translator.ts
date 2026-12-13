import { useCallback, useEffect, useRef, useState } from 'react'
import { decode, describe, isStatus, type SeqtrakEvent } from '@/core/decode'
import { type Mapping, matchFromEvent, translate } from '@/core/mapping'
import { initialState, type LiveState, reduce } from '@/core/state'

export type Port = { id: string; name: string }
export type MidiStatus = 'idle' | 'requesting' | 'ready' | 'unsupported' | 'denied'
export type LogEntry = { id: number; time: number; kind: SeqtrakEvent['kind']; text: string; sent: number; status: boolean }

const STORAGE_KEY = 'seqtrak-translate.mappings'
const LOG_SIZE = 200

function loadMappings(): Mapping[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as Mapping[]) : []
  } catch {
    return []
  }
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
      const event = decode(raw)
      if (!event) return
      const time = msg.timeStamp

      live.current = reduce(live.current, event, time)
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
      else log.current = [{ id: nextLogId.current++, time, kind: event.kind, text: describe(event), sent: out.length, status: isStatus(event) }, ...log.current].slice(0, LOG_SIZE)
      dirty.current = true
    }
    return () => { input.onmidimessage = null }
  }, [access, inputId])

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
    ...frame,
  }
}
