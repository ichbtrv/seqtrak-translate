"use client"

import { Button } from "@/components/ui/button"
import { Dither, INK } from "@/components/ui/dither"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TRACKS } from "@/core/decode"
import { useTranslator } from "@/hooks/use-translator"
import { cn } from "@/lib/utils"

import { MappingEditor } from "./mapping-editor"
import { PatternView } from "./pattern-view"
import { Section } from "./section"
import { Monitor } from "./monitor"
import { TrackRack } from "./track-rack"

function Readout({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex h-full flex-col justify-center gap-1.5 border-l border-hairline px-4", className)}>
      <span className="label">{label}</span>
      <span className="font-mono text-[13px] leading-none tabular-nums">{children}</span>
    </div>
  )
}

function Mark() {
  return (
    <span className="inline-block size-4">
      <Dither mode="radial" pixel={2} palette={[INK.white, INK.pink, INK.signal, INK.data]} />
    </span>
  )
}

function ConnectPanel({ status, connect }: Pick<ReturnType<typeof useTranslator>, "status" | "connect">) {
  return (
    <Section index="00" title="Connect">
      <div className="grid max-w-4xl border border-border bg-panel md:grid-cols-[1fr_15rem]">
        <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-end">
        <ol className="grid gap-3 text-sm">
          {[
            ["USB", "Plug the SEQTRAK into this computer, and any devices you want to control."],
            ["Allow", "Grant MIDI access with SysEx. SysEx carries track, pattern and FX changes."],
            ["Map", "Learn a control, choose what to send and where."],
          ].map(([key, text], i) => (
            <li key={key} className="grid grid-cols-[1.5rem_4rem_1fr] items-baseline gap-2">
              <span className="font-mono text-xs text-muted-foreground">{i + 1}</span>
              <span className="font-medium">{key}</span>
              <span className="text-muted-foreground">{text}</span>
            </li>
          ))}
        </ol>
        <div className="grid gap-2 justify-items-start md:justify-items-end">
          {status === "unsupported" ? (
            <p role="alert" className="max-w-56 text-sm text-destructive">
              This browser has no Web MIDI. Open seqtrak-translate in Chrome or Edge.
            </p>
          ) : (
            <>
              {status === "denied" && (
                <p role="alert" className="max-w-64 text-sm text-destructive">
                  MIDI access was blocked. Allow it in the site settings, then try again.
                </p>
              )}
              <Button variant="primary" size="lg" disabled={status === "requesting"} onClick={connect}>
                {status === "requesting" ? "Waiting for permission" : "Connect MIDI"}
              </Button>
            </>
          )}
        </div>
        </div>
        <div className="relative hidden min-h-48 border-l border-border md:block">
          <Dither mode="linear" angle={125} pixel={4} palette={[INK.clear, INK.pink, INK.signal, INK.data]} />
        </div>
      </div>
    </Section>
  )
}

export default function Translator() {
  const t = useTranslator()
  const selected = t.live.selectedPart === null ? "—" : TRACKS[t.live.selectedPart]

  return (
    <div className="min-h-screen pb-20">
      <header className="sticky top-0 z-10 mb-10 bg-background/92 backdrop-blur-[2px]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-stretch px-6">
        <div className="mr-auto flex items-center gap-2.5">
          <Mark />
          <h1 className="font-mono text-sm font-semibold tracking-[0.08em] uppercase">
            Seqtrak<span className="px-1 text-signal">→</span>Translate
          </h1>
        </div>
        {t.status === "ready" && (
          <div className="flex items-center border-l border-hairline px-4">
            <Select value={t.inputId ?? ""} onValueChange={(v) => t.setInputId(v || null)}>
              <SelectTrigger aria-label="Input device" className="w-48">
                <span className="label mr-1">From</span>
                <SelectValue placeholder="Choose input" />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                {t.inputs.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        <Readout label="Transport">
          <span className="flex items-center gap-2" aria-live="polite">
            <span aria-hidden className="inline-block size-2.5 bg-unlit">
              {t.live.playing && <Dither mode="radial" pixel={1} palette={[INK.white, INK.signal, INK.data]} />}
            </span>
            {t.live.playing ? "Play" : "Stop"}
          </span>
        </Readout>
        <Readout label="Tempo" className="w-24">{t.live.bpm ?? "—"}</Readout>
        <Readout label="Track" className="w-28 pr-0">
          <span className={t.live.selectedPart === null ? "" : "text-signal"}>{selected}</span>
        </Readout>
        </div>
        <div className="h-2">
          <Dither mode="linear" angle={0} pixel={2} palette={[INK.data, INK.signal, INK.pink, INK.clear]} />
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-6">

      {t.status !== "ready" ? (
        <ConnectPanel status={t.status} connect={t.connect} />
      ) : (
        <div className="grid gap-12">
          <Section index="01" title="Tracks" aside={<span className="label">11 parts · ch 1–11</span>}>
            {t.inputId === null && (
              <p role="status" className="mb-3 border border-signal/40 px-3 py-2 text-sm text-signal">
                No SEQTRAK input found. Plug it in over USB, or choose an input above.
              </p>
            )}
            <TrackRack live={t.live} />
          </Section>
          <PatternView live={t.live} reading={t.reading} readPattern={t.readPattern} exportMidi={t.exportMidi} sync={t.sync} startSync={t.startSync} stopSync={t.stopSync} pads={t.pads} setPads={t.setPads} outputs={t.outputs} padOutput={t.padOutput} setPadOutput={t.setPadOutput} />
          <div className="grid gap-12 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] xl:gap-8">
            <MappingEditor
              mappings={t.mappings}
              outputs={t.outputs}
              learning={t.learning}
              fired={t.fired}
              setMappings={t.setMappings}
              setLearning={t.setLearning}
              addMapping={t.addMapping}
            />
            <Monitor log={t.log} clocks={t.clocks} />
          </div>
        </div>
      )}
      </main>
    </div>
  )
}
