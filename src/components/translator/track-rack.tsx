import { Dither, INK } from "@/components/ui/dither"
import { TRACKS } from "@/core/decode"
import type { LiveState, TrackState } from "@/core/state"
import { cn } from "@/lib/utils"

const LEVEL_TICKS = 16
const PAD_PALETTE = [INK.white, INK.pink, INK.signal, INK.data, INK.clear]
const PAN_TICKS = 9

function LevelLadder({ value }: { value: number | null }) {
  const lit = value === null ? 0 : Math.round((value / 127) * LEVEL_TICKS)
  return (
    <div className="flex items-end gap-2" aria-label={`Volume ${value ?? "unknown"}`}>
      <div className="flex flex-col-reverse gap-[3px]">
        {Array.from({ length: LEVEL_TICKS }, (_, i) => (
          <span
            key={i}
            className={cn(
              "block h-px",
              i % 4 === 3 ? "w-5" : "w-3.5",
              i === lit - 1 ? "bg-signal" : i < lit ? "bg-foreground/80" : "bg-unlit"
            )}
          />
        ))}
      </div>
      <span className="font-mono text-[10px] leading-none text-muted-foreground tabular-nums">{value ?? "—"}</span>
    </div>
  )
}

function PanTicks({ value }: { value: number | null }) {
  const at = value === null ? null : Math.round(((value - 1) / 126) * (PAN_TICKS - 1))
  return (
    <div className="flex h-3 items-end gap-[3px]" aria-label={`Pan ${value ?? "unknown"}`}>
      {Array.from({ length: PAN_TICKS }, (_, i) => (
        <span
          key={i}
          className={cn(
            "block w-px",
            i === (PAN_TICKS - 1) / 2 ? "h-3" : "h-2",
            i === at ? "bg-signal" : "bg-unlit"
          )}
        />
      ))}
    </div>
  )
}

function Strip({ part, track, selected }: { part: number; track: TrackState; selected: boolean }) {
  const held = track.activeNotes.length > 0
  return (
    <section
      aria-label={TRACKS[part]}
      className={cn("relative grid min-w-0 content-start justify-items-center gap-3.5 px-2 pt-3.5 pb-4", selected && "bg-signal/[0.05]")}
    >
      {selected && (
        <span aria-hidden className="absolute inset-x-0 top-0 h-1">
          <Dither mode="linear" angle={0} pixel={2} palette={[INK.data, INK.signal, INK.pink]} />
        </span>
      )}
      <header className="grid justify-items-center gap-1">
        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">{String(part + 1).padStart(2, "0")}</span>
        <span className={cn("font-mono text-[11px] font-semibold tracking-[0.06em] whitespace-nowrap", selected && "text-signal")}>
          {TRACKS[part]}
        </span>
      </header>

      <div className="relative aspect-square w-full max-w-14 rounded-[2px] border border-border bg-recess">
        <span aria-hidden className="dither absolute inset-1 text-foreground opacity-[0.07]" />
        <span aria-hidden className={cn("absolute inset-1 transition-opacity duration-75", held ? "opacity-100" : "opacity-0")}>
          <Dither mode="radial" pixel={2} palette={PAD_PALETTE} />
        </span>
        {track.lastNoteAt > 0 && (
          <span key={track.lastNoteAt} aria-hidden className="blink-out absolute inset-1">
            <Dither mode="radial" pixel={2} palette={PAD_PALETTE} />
          </span>
        )}
      </div>
      <span className="-mt-1.5 h-3 font-mono text-[10px] text-muted-foreground">{held ? track.activeNotes.join(" ") : ""}</span>

      <LevelLadder value={track.volume} />
      <PanTicks value={track.pan} />

      <div className="grid grid-cols-3 gap-[3px]" aria-label={`Pattern ${track.pattern === null ? "unknown" : track.pattern + 1}`}>
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={cn(
              "grid size-4 place-items-center rounded-[1px] border font-mono text-[9px] leading-none",
              track.pattern === i ? "border-data bg-data/25 text-foreground" : "border-hairline text-muted-foreground/60"
            )}
          >
            {i + 1}
          </span>
        ))}
      </div>

      <dl className="grid w-full gap-2.5 text-center">
        <div className="grid gap-1">
          <dt className="label text-[9px]">Sound</dt>
          <dd className="font-mono text-[10px] tabular-nums">
            {track.program === null ? "—" : `${track.bankMsb ?? "?"}·${track.bankLsb ?? "?"}·${track.program}`}
          </dd>
        </div>
        <div className="grid min-w-0 gap-1">
          <dt className="label text-[9px]">Last</dt>
          <dd className="truncate font-mono text-[10px]" title={track.lastControl?.name}>
            {track.lastControl ? track.lastControl.name : "—"}
          </dd>
          <dd className="font-mono text-[10px] text-muted-foreground tabular-nums">{track.lastControl?.value ?? ""}</dd>
        </div>
      </dl>
    </section>
  )
}

export function TrackRack({ live }: { live: LiveState }) {
  return (
    <div className="grid grid-cols-3 divide-x divide-hairline border border-border bg-panel sm:grid-cols-6 lg:grid-cols-11 max-lg:[&>*]:border-b max-lg:[&>*]:border-hairline">
      {live.tracks.map((track, part) => (
        <Strip key={part} part={part} track={track} selected={live.selectedPart === part} />
      ))}
    </div>
  )
}
