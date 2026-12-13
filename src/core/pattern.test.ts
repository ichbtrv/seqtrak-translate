import { describe, expect, it } from 'vitest'

import { decode } from './decode'
import { parseStepNote, patternToMidi, replyAddress, stepReadRequest, stepsToRead } from './pattern'
import { initialState, reduce } from './state'

const bytes = (hex: string) => hex.split(' ').map((h) => parseInt(h, 16))

describe('step reads', () => {
  it('asks with a Parameter Request and reads the reply at the same address', () => {
    expect(stepReadRequest(3, 9)).toEqual(bytes('F0 43 30 7F 1C 0C 70 43 09 F7'))
    expect(replyAddress(stepReadRequest(3, 9))).toBe('70 43 09')
  })

  it('decodes a filled step and an empty one (verified reply format: zero data bytes means empty)', () => {
    expect(decode(bytes('F0 43 10 7F 1C 0C 70 40 00 3C 64 00 3C 00 78 F7'))).toEqual({
      kind: 'stepRead', part: 0, step: 0, note: { note: 60, velocity: 100, microTiming: 0, gate: 120 },
    })
    expect(decode(bytes('F0 43 10 7F 1C 0C 70 40 05 F7'))).toEqual({ kind: 'stepRead', part: 0, step: 5, note: null })
  })

  it('reads whole pages, because the reported length is not a bound', () => {
    expect([stepsToRead(1), stepsToRead(16), stepsToRead(17), stepsToRead(null), stepsToRead(128)]).toEqual([16, 16, 32, 16, 128])
  })

  it('centres micro timing on 60', () => {
    expect(parseStepNote([36, 90, 0, 50, 0, 60])?.microTiming).toBe(-10)
  })
})

describe('pattern state', () => {
  const press = (hex: string) => (s: ReturnType<typeof initialState>) => reduce(s, decode(bytes(hex))!, 0)

  it('fills from reads, follows panel presses, and forgets on a pattern change', () => {
    let s = initialState()
    s = press('F0 43 10 7F 1C 0C 70 40 00 3C 64 00 3C 00 78 F7')(s)
    s = press('F0 43 10 7F 1C 0C 70 00 00 04 24 50 00 78 F7')(s)
    expect(Object.keys(s.tracks[0].steps)).toEqual(['0', '4'])
    expect(s.tracks[0].steps[4]).toEqual({ note: 36, velocity: 80, microTiming: 0, gate: 120 })
    s = press('F0 43 10 7F 1C 0C 70 20 00 00 F7')(s)
    expect(s.tracks[0].steps[0]).toBeNull()
    s = press('F0 43 10 7F 1C 0C 30 50 0F 02 F7')(s)
    expect(s.tracks[0].steps).toEqual({})
  })

  it('records pattern lengths', () => {
    const s = reduce(initialState(), decode(bytes('F0 43 10 7F 1C 0C 30 52 18 00 20 F7'))!, 0)
    expect(s.tracks[2].lengths[1]).toBe(32)
  })
})

describe('patternToMidi', () => {
  it('writes a format-0 file at 480 PPQ with one 16th per step', () => {
    const steps = [{ note: 36, velocity: 100, microTiming: 0, gate: 120 }, null, null, null, { note: 38, velocity: 80, microTiming: 10, gate: 60 }]
    const file = patternToMidi(steps, 16, 'KICK')
    expect([...file.slice(0, 14)]).toEqual([...'MThd'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0]))
    const track = [...file.slice(22)]
    const body = track.slice(4 + 4) // skip the name meta event (00 FF 03 04 + "KICK")
    expect(body).toEqual([
      0x00, 0x90, 36, 100,
      0x78, 0x80, 36, 0,           // gate 120
      0x82, 0x72, 0x90, 38, 80,    // 4 steps + 10 ticks micro timing = 490, delta 370
      0x3c, 0x80, 38, 0,           // gate 60
      0x8a, 0x5a, 0xff, 0x2f, 0,   // pad to 16 steps = 1920, delta 1370
    ])
  })
})
