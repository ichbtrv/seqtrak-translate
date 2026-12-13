import { TRACKS } from '../core/decode'
import type { Action, Mapping, Match } from '../core/mapping'
import { PARAMETERS } from '../core/tables.generated'
import type { Port } from './useTranslator'

const MATCH_LABELS: Record<Match['kind'], string> = {
  note: 'Notes',
  cc: 'Control change',
  param: 'SysEx parameter',
  program: 'Sound change',
  pattern: 'Pattern change',
  partSelected: 'Track selected',
  transport: 'Transport + clock',
}

const ACTION_LABELS: Record<Action['kind'], string> = {
  forward: 'Pass through',
  cc: 'Send CC',
  program: 'Send program change',
}

function defaultMatch(kind: Match['kind']): Match {
  switch (kind) {
    case 'cc': return { kind, part: null, cc: 74 }
    case 'param': return { kind, key: '30 40 76', part: null }
    case 'partSelected':
    case 'transport': return { kind }
    default: return { kind, part: null }
  }
}

function defaultAction(kind: Action['kind']): Action {
  switch (kind) {
    case 'forward': return { kind, channel: null }
    case 'cc': return { kind, channel: 1, cc: 1 }
    case 'program': return { kind, channel: 1 }
  }
}

const CHANNELS = Array.from({ length: 16 }, (_, i) => i + 1)

const clamp7 = (s: string) => Math.max(0, Math.min(127, Number(s) || 0))

function PartSelect({ value, onChange }: { value: number | null; onChange: (part: number | null) => void }) {
  return (
    <select aria-label="Track" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
      <option value="">Any track</option>
      {TRACKS.map((t, i) => <option key={t} value={i}>{t}</option>)}
    </select>
  )
}

function MatchFields({ match, onChange }: { match: Match; onChange: (m: Match) => void }) {
  return (
    <>
      <select aria-label="When" value={match.kind} onChange={(e) => onChange(defaultMatch(e.target.value as Match['kind']))}>
        {Object.entries(MATCH_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      {'part' in match && (match.kind !== 'param' || match.key.includes('p')) && <PartSelect value={match.part} onChange={(part) => onChange({ ...match, part })} />}
      {match.kind === 'cc' && (
        <input aria-label="CC number" className="num" type="number" min={0} max={127} value={match.cc}
          onChange={(e) => onChange({ ...match, cc: clamp7(e.target.value) })} />
      )}
      {match.kind === 'param' && (
        <>
          <input aria-label="Parameter address" className="addr" value={match.key} placeholder="30 40 76"
            onChange={(e) => onChange({ ...match, key: e.target.value.toUpperCase().replace(/P/g, 'p') })} />
          <span className="dim param-name">{PARAMETERS[match.key]?.[0] ?? 'unknown address'}</span>
        </>
      )}
    </>
  )
}

function ActionFields({ action, onChange }: { action: Action; onChange: (a: Action) => void }) {
  return (
    <>
      <select aria-label="Then" value={action.kind} onChange={(e) => onChange(defaultAction(e.target.value as Action['kind']))}>
        {Object.entries(ACTION_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      <select aria-label="Channel" value={action.channel ?? ''}
        onChange={(e) => onChange({ ...action, channel: e.target.value === '' ? null : Number(e.target.value) } as Action)}>
        {action.kind === 'forward' && <option value="">Same channel</option>}
        {CHANNELS.map((c) => <option key={c} value={c}>Ch {c}</option>)}
      </select>
      {action.kind === 'cc' && (
        <input aria-label="Output CC number" className="num" type="number" min={0} max={127} value={action.cc}
          onChange={(e) => onChange({ ...action, cc: clamp7(e.target.value) })} />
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
    <section className="panel mappings" aria-label="Mappings">
      <header className="panel-head">
        <h2>Mappings</h2>
        <button type="button" className="btn primary" onClick={addMapping}>
          Add mapping
        </button>
      </header>
      {mappings.length === 0 ? (
        <p className="empty">No mappings yet. Add one, press Learn, then touch the SEQTRAK.</p>
      ) : (
        <ul className="map-list">
          {mappings.map((m) => (
            <li key={m.id} className={m.enabled ? 'map-row' : 'map-row off'}>
              <span key={fired[m.id] ?? 0} className={fired[m.id] ? 'fire flash' : 'fire'} aria-hidden />
              <input type="checkbox" aria-label="Enabled" checked={m.enabled} onChange={(e) => update(m.id, { enabled: e.target.checked })} />
              <input aria-label="Name" className="name" value={m.name} onChange={(e) => update(m.id, { name: e.target.value })} />
              <div className="map-when">
                <span className="tag">When</span>
                <MatchFields match={m.match} onChange={(match) => update(m.id, { match })} />
                <button type="button" className={learning === m.id ? 'btn learn active' : 'btn learn'}
                  aria-pressed={learning === m.id}
                  onClick={() => setLearning(learning === m.id ? null : m.id)}>
                  {learning === m.id ? 'Listening…' : 'Learn'}
                </button>
              </div>
              <div className="map-then">
                <span className="tag">Then</span>
                <ActionFields action={m.action} onChange={(action) => update(m.id, { action })} />
                <select aria-label="Output device" value={m.output ?? ''} onChange={(e) => update(m.id, { output: e.target.value || null })}>
                  <option value="">No output</option>
                  {outputs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  {m.output && !outputs.some((p) => p.id === m.output) && <option value={m.output}>(disconnected)</option>}
                </select>
              </div>
              <button type="button" className="btn ghost" aria-label={`Delete ${m.name}`}
                onClick={() => setMappings((ms) => ms.filter((x) => x.id !== m.id))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
