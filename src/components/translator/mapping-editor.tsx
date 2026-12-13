"use client"

import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dither, INK } from "@/components/ui/dither"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { TRACKS } from "@/core/decode"
import type { Action, Mapping, Match } from "@/core/mapping"
import { PARAMETERS } from "@/core/tables.generated"
import type { Port } from "@/hooks/use-translator"
import { cn } from "@/lib/utils"

import { Section } from "./section"

const MATCH_LABELS: Record<Match["kind"], string> = {
  note: "Notes",
  cc: "Control change",
  param: "SysEx parameter",
  program: "Sound change",
  pattern: "Pattern change",
  step: "Step button",
  partSelected: "Track selected",
  transport: "Transport + clock",
}

const ACTION_LABELS: Record<Action["kind"], string> = {
  forward: "Pass through",
  cc: "Send CC",
  program: "Send program",
  note: "Send note",
}

// Radix Select can't use "" as an item value, so "no choice" gets a sentinel.
const ANY = "any"

function defaultMatch(kind: Match["kind"]): Match {
  switch (kind) {
    case "cc": return { kind, part: null, cc: 74 }
    case "param": return { kind, key: "30 40 76", part: null }
    case "step": return { kind, part: null, step: null }
    case "partSelected":
    case "transport": return { kind }
    default: return { kind, part: null }
  }
}

function defaultAction(kind: Action["kind"]): Action {
  switch (kind) {
    case "forward": return { kind, channel: null }
    case "cc": return { kind, channel: 1, cc: 1 }
    case "program": return { kind, channel: 1 }
    case "note": return { kind, channel: 1, note: 36 }
  }
}

// Ableton's naming: note 60 is C3.
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
const noteName = (n: number) => `${NAMES[n % 12]}${Math.floor(n / 12) - 2}`

const clamp7 = (s: string) => Math.max(0, Math.min(127, Number(s) || 0))

function Pick<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        {options.map(([v, text]) => <SelectItem key={v} value={v}>{text}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

const PART_OPTIONS = [[ANY, "Any track"], ...TRACKS.map((t, i) => [String(i), t] as const)] as const
const STEP_OPTIONS = [[ANY, "Any step"], ...Array.from({ length: 128 }, (_, i) => [String(i), `Step ${i + 1}`] as const)] as const
const CHANNEL_OPTIONS = Array.from({ length: 16 }, (_, i) => [String(i + 1), `Ch ${i + 1}`] as const)

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <Input aria-label={label} type="number" min={0} max={127} value={value} className="w-16"
      onChange={(e) => onChange(clamp7(e.target.value))} />
  )
}

function MatchFields({ match, onChange }: { match: Match; onChange: (m: Match) => void }) {
  const showPart = "part" in match && (match.kind !== "param" || match.key.includes("p"))
  return (
    <>
      <Pick label="When" value={match.kind} className="w-40"
        options={Object.entries(MATCH_LABELS) as [Match["kind"], string][]}
        onChange={(k) => onChange(defaultMatch(k))} />
      {showPart && (
        <Pick label="Track" value={match.part === null ? ANY : String(match.part)} className="w-28" options={PART_OPTIONS}
          onChange={(v) => onChange({ ...match, part: v === ANY ? null : Number(v) })} />
      )}
      {match.kind === "step" && (
        <Pick label="Step" value={match.step === null ? ANY : String(match.step)} className="w-28" options={STEP_OPTIONS}
          onChange={(v) => onChange({ ...match, step: v === ANY ? null : Number(v) })} />
      )}
      {match.kind === "cc" && <NumberField label="CC number" value={match.cc} onChange={(cc) => onChange({ ...match, cc })} />}
      {match.kind === "param" && (
        <>
          <Input aria-label="Parameter address" value={match.key} placeholder="30 40 76" className="w-[5.5rem]"
            onChange={(e) => onChange({ ...match, key: e.target.value.toUpperCase().replace(/P/g, "p") })} />
          <span className="max-w-48 truncate text-xs text-muted-foreground">{PARAMETERS[match.key]?.[0] ?? "Unknown address"}</span>
        </>
      )}
    </>
  )
}

function ActionFields({ action, onChange }: { action: Action; onChange: (a: Action) => void }) {
  const channelOptions = action.kind === "forward" ? [[ANY, "Same ch"] as const, ...CHANNEL_OPTIONS] : CHANNEL_OPTIONS
  return (
    <>
      <Pick label="Then" value={action.kind} className="w-36"
        options={Object.entries(ACTION_LABELS) as [Action["kind"], string][]}
        onChange={(k) => onChange(defaultAction(k))} />
      <Pick label="Channel" value={action.channel === null ? ANY : String(action.channel)} className="w-24"
        options={channelOptions}
        onChange={(v) => onChange({ ...action, channel: v === ANY ? null : Number(v) } as Action)} />
      {action.kind === "cc" && <NumberField label="Output CC number" value={action.cc} onChange={(cc) => onChange({ ...action, cc })} />}
      {action.kind === "note" && (
        <>
          <NumberField label="Note number" value={action.note} onChange={(note) => onChange({ ...action, note })} />
          <span className="w-8 font-mono text-xs text-muted-foreground">{noteName(action.note)}</span>
        </>
      )}
    </>
  )
}

type Props = {
  mappings: Mapping[]
  outputs: Port[]
  learning: string | null
  fired: Record<string, number>
  setMappings: (update: (ms: Mapping[]) => Mapping[]) => void
  setLearning: (id: string | null) => void
  addMapping: () => void
}

export function MappingEditor({ mappings, outputs, learning, fired, setMappings, setLearning, addMapping }: Props) {
  const update = (id: string, patch: Partial<Mapping>) =>
    setMappings((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)))

  return (
    <Section
      index="02"
      title="Mappings"
      aside={<Button variant="primary" onClick={addMapping}>Add mapping</Button>}
    >
      {mappings.length === 0 ? (
        <div className="border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
          No mappings yet. Add one, press <span className="font-mono text-xs text-foreground">LEARN</span>, then touch the SEQTRAK.
        </div>
      ) : (
        <ul className="divide-y divide-hairline border border-border bg-panel">
          {mappings.map((m, i) => {
            const isLearning = learning === m.id
            const outputOptions = [
              [ANY, "No output"] as const,
              ...outputs.map((p) => [p.id, p.name] as const),
              ...(m.output && !outputs.some((p) => p.id === m.output) ? [[m.output, "Disconnected"] as const] : []),
            ]
            return (
              <li key={m.id} className={cn("grid gap-2.5 px-3 py-3 transition-opacity", !m.enabled && "opacity-50")}>
                <div className="flex items-center gap-3">
                  <span className="relative size-2.5 bg-unlit" aria-hidden>
                    {fired[m.id] && (
                      <span key={fired[m.id]} className="blink-out absolute inset-0">
                        <Dither mode="radial" pixel={1} palette={[INK.white, INK.signal, INK.data]} />
                      </span>
                    )}
                  </span>
                  <span className="w-5 font-mono text-[11px] text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <Switch aria-label="Enabled" checked={m.enabled} onCheckedChange={(enabled) => update(m.id, { enabled })} />
                  <Input aria-label="Name" value={m.name} className="w-44 font-sans text-[13px]"
                    onChange={(e) => update(m.id, { name: e.target.value })} />
                  <div className="ml-auto flex items-center gap-1">
                    <Button variant={isLearning ? "signal" : "default"} aria-pressed={isLearning}
                      onClick={() => setLearning(isLearning ? null : m.id)}>
                      {isLearning ? "Listening" : "Learn"}
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${m.name}`}
                      onClick={() => setMappings((ms) => ms.filter((x) => x.id !== m.id))}>
                      <XIcon />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-2 pl-[3.25rem] lg:grid-cols-[2.75rem_1fr]">
                  <span className="label self-center">When</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <MatchFields match={m.match} onChange={(match) => update(m.id, { match })} />
                  </div>
                  <span className="label self-center">Then</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ActionFields action={m.action} onChange={(action) => update(m.id, { action })} />
                    <span className="px-1 font-mono text-xs text-muted-foreground">→</span>
                    <Pick label="Output device" value={m.output ?? ANY} className="w-44" options={outputOptions}
                      onChange={(v) => update(m.id, { output: v === ANY ? null : v })} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {!outputs.some((p) => /IAC/i.test(p.name)) && (
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          <span className="label mr-2 text-foreground">Ableton</span>
          To send into a DAW on this Mac, open Audio MIDI Setup → Window → Show MIDI Studio, double-click{" "}
          <span className="font-medium text-foreground">IAC Driver</span>, tick “Device is online”, then reconnect. Pick{" "}
          <span className="font-mono text-foreground">IAC Driver Bus 1</span> as the output here and as a MIDI input in Ableton.
        </p>
      )}
    </Section>
  )
}
