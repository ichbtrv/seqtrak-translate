import { TRACKS } from '../core/decode'
import type { LiveState, TrackState } from '../core/state'

const METER_SEGMENTS = 8

function Meter({ value }: { value: number | null }) {
  const lit = value === null ? 0 : Math.round((value / 127) * METER_SEGMENTS)
  return (
    <div className="meter" aria-label={`Volume ${value ?? 'unknown'}`}>
      {Array.from({ length: METER_SEGMENTS }, (_, i) => (
        <span key={i} className={METER_SEGMENTS - i <= lit ? 'seg on' : 'seg'} />
      ))}
    </div>
  )
}

function Pan({ value }: { value: number | null }) {
  const pos = value === null ? 50 : ((value - 1) / 126) * 100
  return (
    <div className="pan" aria-label={`Pan ${value ?? 'unknown'}`}>
      <span className="pan-dot" style={{ left: `${pos}%` }} />
    </div>
  )
}

function Strip({ part, track, selected }: { part: number; track: TrackState; selected: boolean }) {
  const held = track.activeNotes.length > 0
  return (
    <section className={selected ? 'strip selected' : 'strip'} aria-label={TRACKS[part]}>
      <header className="strip-head">
        <span className="strip-ch">CH {String(part + 1).padStart(2, '0')}</span>
        <span className="strip-name">{TRACKS[part]}</span>
      </header>
      <div className="led-wrap">
        <span className={held ? 'led on' : 'led'} />
        {track.lastNoteAt > 0 && <span key={track.lastNoteAt} className="led flash" />}
      </div>
      <div className="strip-note">{held ? track.activeNotes.join(' ') : '—'}</div>
      <Meter value={track.volume} />
      <Pan value={track.pan} />
      <div className="patterns" aria-label={`Pattern ${track.pattern === null ? 'unknown' : track.pattern + 1}`}>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={track.pattern === i ? 'pat on' : 'pat'} />
        ))}
      </div>
      <dl className="strip-meta">
        <dt>Sound</dt>
        <dd>{track.program === null ? '—' : `${track.bankMsb ?? '?'}·${track.bankLsb ?? '?'}·${track.program}`}</dd>
        <dt>Last</dt>
        <dd title={track.lastControl?.name}>{track.lastControl ? `${track.lastControl.name} ${track.lastControl.value}` : '—'}</dd>
      </dl>
    </section>
  )
}

export function TrackRack({ live }: { live: LiveState }) {
  return (
    <div className="rack">
      {live.tracks.map((track, part) => (
        <Strip key={part} part={part} track={track} selected={live.selectedPart === part} />
      ))}
    </div>
  )
}
