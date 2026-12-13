import type { LogEntry } from "@/hooks/use-translator"
import { cn } from "@/lib/utils"

import { Section } from "./section"

const KIND_COLOR: Partial<Record<LogEntry["kind"], string>> = {
  note: "text-signal",
  param: "text-data",
  partSelected: "text-data",
  pattern: "text-data",
  unknown: "text-destructive",
}

export function Monitor({ log, clocks }: { log: LogEntry[]; clocks: number }) {
  return (
    <Section
      index="03"
      title="Monitor"
      aside={<span className="label tabular-nums">{clocks} clock</span>}
    >
      <div className="border border-border bg-recess">
        {log.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Play a pad, turn a knob or move an FX slider on the SEQTRAK.
          </p>
        ) : (
          <ol aria-label="Incoming events" className="max-h-[560px] overflow-y-auto font-mono text-[11px] leading-tight">
            {log.map((e) => (
              <li key={e.id} className="grid grid-cols-[6.5rem_1fr_auto] gap-3 border-b border-hairline px-3 py-[5px] last:border-b-0">
                <span className={cn("truncate text-muted-foreground", KIND_COLOR[e.kind])}>{e.kind}</span>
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
