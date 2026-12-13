"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TRACKS } from "@/core/decode"
import { stepsToRead } from "@/core/pattern"
import type { LiveState } from "@/core/state"
import type { Reading, Sync } from "@/hooks/use-translator"
import { cn } from "@/lib/utils"

import { Section } from "./section"

// Step reads (70 4p ss) are verified for drum tracks only; synth tracks use the piano-roll model.
const DRUM_PARTS = [0, 1, 2, 3, 4, 5, 6]
const FOLLOW = "follow"

export function PatternView({
  live,
  reading,
  readPattern,
  exportMidi,
  sync,
  startSync,
  stopSync,
}: {
  live: LiveState
  reading: Reading
  readPattern: (part: number) => Promise<boolean>
  exportMidi: (part: number, name: string) => void
  sync: Sync
  startSync: (part: number) => Promise<boolean>
  stopSync: () => void
}) {
  const [chosen, setChosen] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const selected = live.selectedPart !== null && DRUM_PARTS.includes(live.selectedPart) ? live.selectedPart : 0
  const part = sync?.part ?? chosen ?? selected
  const track = live.tracks[part]
  const pattern = track.pattern ?? 0
  const length = track.lengths[pattern]
  const shown = stepsToRead(length)
  const known = Object.keys(track.steps).length > 0
  const busy = reading !== null

  const read = async () => {
    setFailed(false)
    setFailed(!(await readPattern(part)))
  }

  const toggleSync = async (on: boolean) => {
    setFailed(false)
    if (!on) return stopSync()
    if (!(await startSync(part))) {
      stopSync()
      setFailed(true)
    }
  }

  return (
    <Section
      index="02"
      title="Pattern"
      aside={
        <>
          <span className="label tabular-nums">
            {busy ? `Reading ${reading.done}/${reading.total || "…"}` : `Pattern ${track.pattern === null ? "—" : pattern + 1} · ${length ?? "?"} steps`}
          </span>
          <Select value={chosen === null ? FOLLOW : String(chosen)} onValueChange={(v) => setChosen(v === FOLLOW ? null : Number(v))}>
            <SelectTrigger aria-label="Pattern track" className="w-40" disabled={sync !== null}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectItem value={FOLLOW}>Selected · {TRACKS[selected]}</SelectItem>
              {DRUM_PARTS.map((p) => <SelectItem key={p} value={String(p)}>{TRACKS[p]}</SelectItem>)}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2">
            <span className="label">Sync to Ableton</span>
            <Switch size="sm" checked={sync !== null} onCheckedChange={toggleSync} disabled={busy && sync === null} aria-label="Sync this pattern to an Ableton clip" />
          </label>
          <Button onClick={read} disabled={busy}>Read</Button>
          <Button variant="primary" onClick={() => exportMidi(part, TRACKS[part])} disabled={busy || !known}>Export .mid</Button>
        </>
      }
    >
      {failed && (
        <p role="status" className="mb-3 border border-signal/40 px-3 py-2 text-sm text-signal">
          The SEQTRAK didn&apos;t answer. Check that its output port is available and SysEx is on.
        </p>
      )}
      {sync && !sync.reachable && (
        <p role="status" className="mb-3 border border-signal/40 px-3 py-2 text-sm text-signal">
          Ableton isn&apos;t answering. Put the SEQTRAK Bridge device on a MIDI track; edits sent before then are lost, so toggle sync again once it&apos;s there.
        </p>
      )}
      <ol aria-label={`${TRACKS[part]} steps`} className="grid grid-cols-16 gap-1">
        {Array.from({ length: shown }, (_, i) => {
          const step = track.steps[i]
          return (
            <li
              key={i}
              title={step ? `Step ${i + 1}: note ${step.note}, velocity ${step.velocity}` : `Step ${i + 1}: ${step === null ? "empty" : "not read"}`}
              className={cn(
                "relative flex h-9 items-end border px-1 pb-0.5 font-mono text-[10px] tabular-nums",
                i % 4 === 0 ? "border-foreground/30" : "border-hairline",
                step === undefined && "bg-[radial-gradient(var(--grid)_1px,transparent_1px)] bg-size-[4px_4px] text-muted-foreground/60",
                step === null && "bg-recess text-muted-foreground/60",
                step && "border-signal bg-signal/15 text-signal",
                length !== null && i >= length && "opacity-40",
              )}
            >
              {step && <span aria-hidden className="absolute inset-x-0 top-0 bg-signal" style={{ height: `${Math.max(2, Math.round((step.velocity / 127) * 6))}px` }} />}
              {step ? step.note : i + 1}
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
