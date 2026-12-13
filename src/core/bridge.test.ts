import { describe, expect, it } from 'vitest'
import { padMessage, rackEdit, rackStepEdits } from './bridge'

const hit = { note: 60, velocity: 100, microTiming: 0, gate: 120 }
const pattern = (length: number, on: number[]) => Array.from({ length }, (_, i) => (on.includes(i) ? hit : null))

describe('Drum Rack clip edits for the Ableton bridge', () => {
  it('puts each part on its own pad, whatever note the SEQTRAK step holds', () => {
    const edit = rackEdit([
      { pitch: 36, steps: pattern(16, [0]), length: 16 },
      { pitch: 38, steps: pattern(16, [4]), length: 16 },
    ])
    expect(edit).toEqual({
      from: 0, span: 4, length: 4,
      notes: [
        { pitch: 36, start: 0, duration: 0.25, velocity: 100 },
        { pitch: 38, start: 1, duration: 0.25, velocity: 100 },
      ],
    })
  })

  it('makes the clip as long as the longest part and repeats shorter ones', () => {
    const edit = rackEdit([
      { pitch: 36, steps: pattern(16, [0]), length: 16 },
      { pitch: 42, steps: pattern(32, [31]), length: 32 },
    ])
    expect(edit.length).toBe(8)
    expect(edit.notes.map((n) => [n.pitch, n.start])).toEqual([[36, 0], [36, 4], [42, 7.75]])
  })

  it('clears the old length when the clip shrinks', () => {
    expect(rackEdit([{ pitch: 36, steps: [], length: 16 }], 32)).toMatchObject({ from: 0, span: 8, length: 4 })
  })

  it('keeps micro timing, but never before the clip start', () => {
    const steps = [{ ...hit, microTiming: -60 }, { ...hit, microTiming: 30 }]
    expect(rackEdit([{ pitch: 36, steps, length: 16 }]).notes.map((n) => n.start)).toEqual([0, 0.3125])
  })

  it('edits a step on its pad only, at every repeat, within half a step of it', () => {
    const kick = { pitch: 36, steps: pattern(16, []), length: 16 }
    expect(rackStepEdits(kick, 4, hit, 32)).toEqual([
      { from: 0.875, span: 0.25, pitch: 36, notes: [{ pitch: 36, start: 1, duration: 0.25, velocity: 100 }] },
      { from: 4.875, span: 0.25, pitch: 36, notes: [{ pitch: 36, start: 5, duration: 0.25, velocity: 100 }] },
    ])
    expect(rackStepEdits(kick, 0, null, 16)).toEqual([{ from: 0, span: 0.125, pitch: 36, notes: [] }])
  })
})

describe('live pads', () => {
  const pads = [36, 38, 39, 42, 46, 45, 50]
  it('moves a drum track note to its pad and keeps the velocity', () => {
    expect(padMessage({ kind: 'note', part: 1, note: 60, velocity: 90, on: true }, pads)).toEqual([0x90, 38, 90])
    expect(padMessage({ kind: 'note', part: 1, note: 60, velocity: 0, on: false }, pads)).toEqual([0x80, 38, 0])
  })
  it('ignores synth tracks and everything that is not a note', () => {
    expect(padMessage({ kind: 'note', part: 7, note: 60, velocity: 90, on: true }, pads)).toBeNull()
    expect(padMessage({ kind: 'step', part: 0, step: 1, on: true, note: 60, velocity: 100, gate: 120 }, pads)).toBeNull()
  })
})
