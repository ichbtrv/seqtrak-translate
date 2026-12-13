import type { LogEntry } from './useTranslator'

export function EventLog({ log, clocks }: { log: LogEntry[]; clocks: number }) {
  return (
    <section className="panel log" aria-label="Event log">
      <header className="panel-head">
        <h2>Incoming</h2>
        <span className="dim">{clocks} clock ticks</span>
      </header>
      {log.length === 0 ? (
        <p className="empty">Play a pad, turn a knob or move an FX slider on the SEQTRAK.</p>
      ) : (
        <ol className="log-list">
          {log.map((e) => (
            <li key={e.id} className={`log-row k-${e.kind}`}>
              <span className="log-kind">{e.kind}</span>
              <span className="log-text">{e.text}</span>
              {e.sent > 0 && <span className="log-sent">→ {e.sent}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
