"use client"

import { useState } from "react"

import { Switch } from "@/components/ui/switch"
import type { LogEntry } from "@/hooks/use-translator"
import { cn } from "@/lib/utils"

import { Section } from "./section"

const KIND_COLOR: Partial<Record<LogEntry["kind"], string>> = {
  note: "text-signal",
  param: "text-data",
  partSelected: "text-data",
  pattern: "text-data",
  step: "text-signal",
  unknown: "text-destructive",
}

export function Monitor({ log, clocks }: { log: LogEntry[]; clocks: number }) {
  const [showStatus, setShowStatus] = useState(false)
  const shown = showStatus ? log : log.filter((e) => !e.status)
  return (
    <Section
      index="04"
      title="Monitor"
      aside={
        <>
          <label className="flex items-center gap-2">
            <span className="label">Status</span>
            <Switch size="sm" checked={showStatus} onCheckedChange={setShowStatus} aria-label="Show status messages" />
          </label>
          <span className="label tabular-nums">{clocks} clock</span>
        </>
      }
    >
      <div className="border border-border bg-recess">
        {shown.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Play a pad, turn a knob or move an FX slider on the SEQTRAK.
          </p>
        ) : (
          <ol aria-label="Incoming events" className="max-h-[560px] overflow-y-auto font-mono text-[11px] leading-tight">
            {shown.map((e) => (
              <li key={e.id} className="grid grid-cols-[6.5rem_1fr_auto] gap-3 border-b border-hairline px-3 py-[5px] last:border-b-0">
                <span className={cn("truncate text-muted-foreground", !e.status && KIND_COLOR[e.kind])}>{e.status ? "status" : e.kind}</span>
                <span className="truncate">{e.text}</span>
                {e.sent > 0 ? <span className="text-signal tabular-nums">→{e.sent}</span> : <span />}
              </li>
            ))}
          </ol>
        )}
      </div>
    </Section>
  )
}
