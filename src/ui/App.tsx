import { TRACKS } from '../core/decode'
import { EventLog } from './EventLog'
import { MappingEditor } from './MappingEditor'
import { TrackRack } from './TrackRack'
import { useTranslator } from './useTranslator'

function ConnectPanel({ status, connect }: Pick<ReturnType<typeof useTranslator>, 'status' | 'connect'>) {
  if (status === 'unsupported') {
    return (
      <div className="notice warn" role="alert">
        This browser has no Web MIDI. Open seqtrak-translate in Chrome or Edge.
      </div>
    )
  }
  return (
    <div className="notice">
      <p>
        Connect the SEQTRAK over USB, then allow MIDI access. SysEx access is needed to see track changes,
        pattern changes and every FX parameter.
      </p>
      {status === 'denied' && <p className="warn-text">MIDI access was blocked. Allow it in the site settings, then try again.</p>}
      <button type="button" className="btn primary" disabled={status === 'requesting'} onClick={connect}>
        {status === 'requesting' ? 'Waiting for permission…' : 'Connect MIDI'}
      </button>
    </div>
  )
}

export default function App() {
  const t = useTranslator()
  const selected = t.live.selectedPart === null ? '—' : TRACKS[t.live.selectedPart]

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand">
          seqtrak<span className="brand-arrow">→</span>translate
        </h1>
        {t.status === 'ready' && (
          <label className="field">
            <span className="tag">From</span>
            <select value={t.inputId ?? ''} onChange={(e) => t.setInputId(e.target.value || null)}>
              <option value="">Choose input…</option>
              {t.inputs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
        <div className="status" aria-live="polite">
          <span className={t.live.playing ? 'led small on' : 'led small'} aria-hidden />
          <span>{t.live.playing ? 'Playing' : 'Stopped'}</span>
          <span className="dim">·</span>
          <span>{t.live.bpm === null ? '— BPM' : `${t.live.bpm} BPM`}</span>
          <span className="dim">·</span>
          <span>Track <strong>{selected}</strong></span>
        </div>
      </header>

      {t.status !== 'ready' ? (
        <ConnectPanel status={t.status} connect={t.connect} />
      ) : (
        <>
          {t.inputId === null && (
            <div className="notice warn" role="status">No SEQTRAK input found. Plug it in over USB, or pick an input above.</div>
          )}
          <TrackRack live={t.live} />
          <div className="columns">
            <MappingEditor mappings={t.mappings} outputs={t.outputs} learning={t.learning} fired={t.fired}
              setMappings={t.setMappings} setLearning={t.setLearning} addMapping={t.addMapping} />
            <EventLog log={t.log} clocks={t.clocks} />
          </div>
        </>
      )}
    </div>
  )
}
