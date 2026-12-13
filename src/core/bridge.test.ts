import { describe, expect, it } from 'vitest'
import { patternEdit, stepEdit } from './bridge'

const kick = { note: 36, velocity: 100, microTiming: 0, gate: 120 }

describe('clip edits for the Ableton bridge', () => {
  it('turns a pattern into notes in beats and sets the clip length', () => {
    const steps = Array.from({ length: 16 }, (_, i) => (i === 0 || i === 7 ? kick : null))
    expect(patternEdit(steps, 16)).toEqual({
      from: 0, span: 4, length: 4,
      notes: [
        { pitch: 36, start: 0, duration: 0.25, velocity: 100 },
        { pitch: 36, start: 1.75, duration: 0.25, velocity: 100 },
      ],
    })
  })

  it('keeps micro timing, but never before the clip start', () => {
    const late = patternEdit([{ ...kick, microTiming: -60 }, { ...kick, microTiming: 30 }], 2).notes
    expect(late.map((n) => n.start)).toEqual([0, 0.3125])
  })

  it('replaces a step with the notes within half a step of it', () => {
    expect(stepEdit(4, kick)).toEqual({ from: 0.875, span: 0.25, notes: [{ pitch: 36, start: 1, duration: 0.25, velocity: 100 }] })
    expect(stepEdit(0, null)).toEqual({ from: 0, span: 0.125, notes: [] })
  })
})
