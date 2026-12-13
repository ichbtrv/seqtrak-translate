import { describe, expect, it } from 'vitest'
import { decode } from './decode'
import { type Mapping, matchFromEvent, translate } from './mapping'
import { initialState, reduce } from './state'

const bytes = (s: string) => s.split(' ').map((b) => parseInt(b, 16))

describe('decode', () => {
  it('decodes a two-byte Parameter Change (tempo 120)', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 30 40 76 00 78 F7'))).toMatchObject({
      kind: 'param', key: '30 40 76', part: null, value: 120,
    })
  })

  it('ignores the device number nibble', () => {
    expect(decode(bytes('F0 43 13 7F 1C 0C 30 40 76 00 78 F7'))).toMatchObject({ kind: 'param', value: 120 })
  })

  it('decodes a track change broadcast', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 01 10 27 07 F7'))).toEqual({ kind: 'partSelected', part: 7 })
  })

  it('decodes a pattern change, taking the part from the mid byte', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 30 52 0F 03 F7'))).toEqual({ kind: 'pattern', part: 2, pattern: 3 })
  })

  it('resolves per-part parameters and keeps their key', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 30 58 00 64 F7'))).toMatchObject({ kind: 'param', key: '30 5p 00', part: 8, value: 100 })
  })

  it('decodes step-on and step-off from the front panel', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 70 06 00 08 3C 64 00 78 F7'))).toEqual({ kind: 'step', part: 6, step: 8, on: true, note: 60, velocity: 100, gate: 120 })
    expect(decode(bytes('F0 43 10 7F 1C 0C 70 26 00 08 F7'))).toEqual({ kind: 'step', part: 6, step: 8, on: false, note: null, velocity: null, gate: null })
  })

  it('keeps unknown SysEx instead of dropping it', () => {
    expect(decode(bytes('F0 7E 7F 06 01 F7'))).toMatchObject({ kind: 'unknown' })
  })

  it('maps channel to part (channel = part + 1)', () => {
    expect(decode([0x97, 60, 100])).toEqual({ kind: 'note', part: 7, note: 60, velocity: 100, on: true })
    expect(decode([0x90, 36, 0])).toMatchObject({ on: false })
    expect(decode([0xb7, 74, 90])).toMatchObject({ kind: 'cc', part: 7, cc: 74, name: 'Filter Cutoff Frequency' })
  })

  it('drops only active sensing', () => {
    expect(decode([0xfe])).toBeNull()
    expect(decode([0xf8])).toEqual({ kind: 'clock' })
  })
})

describe('reduce', () => {
  it('tracks selection, preset triplet and transport', () => {
    let s = initialState()
    for (const raw of [bytes('F0 43 10 7F 1C 0C 01 10 27 08 F7'), [0xb8, 0, 63], [0xb8, 32, 5], [0xc8, 12], [0xfa]]) {
      const e = decode(raw)
      if (e) s = reduce(s, e, 0)
    }
    expect(s.selectedPart).toBe(8)
    expect(s.tracks[8]).toMatchObject({ bankMsb: 63, bankLsb: 5, program: 12 })
    expect(s.playing).toBe(true)
  })

  it('takes BPM from the tempo parameter, for units that send no clock', () => {
    const e = decode(bytes('F0 43 10 7F 1C 0C 30 40 76 01 0B F7'))!
    expect(reduce(initialState(), e, 0).bpm).toBe(139)
  })

  it('folds a two-byte parameter whose size is only in the app column (MasterKnobMode)', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 01 10 2D 0E 0E F7'))).toMatchObject({ key: '01 10 2D', value: (0x0e << 7) | 0x0e })
  })

  it('derives BPM from 24 clocks per beat', () => {
    let s = initialState()
    for (let i = 1; i <= 48; i++) s = reduce(s, { kind: 'clock' }, i * (500 / 24))
    expect(s.bpm).toBe(120)
  })
})

describe('step to note', () => {
  const base = { id: 's', name: 't', enabled: true, output: 'out' } as const
  const on = bytes('F0 43 10 7F 1C 0C 70 04 00 02 3C 50 00 78 F7')
  const off = bytes('F0 43 10 7F 1C 0C 70 24 00 02 F7')

  it('learns a step press so that both on and off presses match', () => {
    const m: Mapping = { ...base, match: matchFromEvent(decode(on)!)!, action: { kind: 'note', channel: 10, note: 36 } }
    expect(m.match).toEqual({ kind: 'step', part: null, step: 2 })
    expect(translate(decode(on)!, on, [m]).map((o) => o.data)).toEqual([[0x99, 36, 0x50], [0x89, 36, 0]])
    expect(translate(decode(off)!, off, [m]).map((o) => o.data)).toEqual([[0x99, 36, 100], [0x89, 36, 0]])
  })

  it('does not fire for another step on the same track', () => {
    const m: Mapping = { ...base, match: { kind: 'step', part: 4, step: 2 }, action: { kind: 'note', channel: 1, note: 36 } }
    const other = bytes('F0 43 10 7F 1C 0C 70 04 00 03 3C 50 00 78 F7')
    expect(translate(decode(other)!, other, [m])).toHaveLength(0)
  })

  it('never learns status chatter', () => {
    expect(matchFromEvent(decode(bytes('F0 43 10 7F 1C 0C 01 13 39 01 01 F7'))!)).toBeNull()
    expect(matchFromEvent(decode(bytes('F0 43 10 7F 1C 0C 01 10 2D 01 01 F7'))!)).toBeNull()
  })
})

describe('translate', () => {
  const base = { id: '1', name: 't', enabled: true, output: 'out' } as const

  it('forwards notes on a new channel', () => {
    const m: Mapping = { ...base, match: { kind: 'note', part: 0 }, action: { kind: 'forward', channel: 3 } }
    expect(translate(decode([0x90, 36, 110])!, [0x90, 36, 110], [m])).toEqual([{ mappingId: '1', output: 'out', data: [0x92, 36, 110] }])
  })

  it('turns an FX parameter change into a CC', () => {
    const raw = bytes('F0 43 10 7F 1C 0C 30 45 05 00 40 F7')
    const event = decode(raw)!
    const m: Mapping = { ...base, match: matchFromEvent(event)!, action: { kind: 'cc', channel: 1, cc: 74 } }
    expect(translate(event, raw, [m])).toEqual([{ mappingId: '1', output: 'out', data: [0xb0, 74, 0x40] }])
  })

  it('skips disabled mappings and mappings without an output', () => {
    const m: Mapping = { ...base, match: { kind: 'transport' }, action: { kind: 'forward', channel: null } }
    expect(translate({ kind: 'clock' }, [0xf8], [m])).toHaveLength(1)
    expect(translate({ kind: 'clock' }, [0xf8], [{ ...m, enabled: false }])).toHaveLength(0)
    expect(translate({ kind: 'clock' }, [0xf8], [{ ...m, output: null }])).toHaveLength(0)
  })
})
