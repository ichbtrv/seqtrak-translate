// Runs in the page before the app: a fake SEQTRAK on Web MIDI, so screenshots need no hardware and look the same
// every time. Messages carry their own timestamps; nothing here reads the clock.
const port = (id, name, type) => ({ id, name, type, manufacturer: 'Yamaha', state: 'connected', connection: 'open', onmidimessage: null, send() {} })
const input = port('seqtrak-in', 'SEQTRAK', 'input')
const outputs = [port('seqtrak-out', 'SEQTRAK', 'output'), port('iac-1', 'IAC Driver Bus 1', 'output')]

navigator.requestMIDIAccess = async () => ({
  sysexEnabled: true,
  inputs: new Map([[input.id, input]]),
  outputs: new Map(outputs.map((o) => [o.id, o])),
  onstatechange: null,
})

let time = 1000
window.__seqtrak = (messages) => {
  for (const data of messages) {
    time += 40
    input.onmidimessage?.({ data: Uint8Array.from(data), timeStamp: time })
  }
}

localStorage.setItem('seqtrak-translate.mappings', JSON.stringify([
  { id: 'kick', name: 'Kick to Drum Rack', enabled: true, match: { kind: 'note', part: 0 }, action: { kind: 'note', channel: 10, note: 36 }, output: 'iac-1' },
  { id: 'cutoff', name: 'Synth 1 cutoff', enabled: true, match: { kind: 'cc', part: 7, cc: 74 }, action: { kind: 'cc', channel: 1, cc: 74 }, output: 'iac-1' },
  { id: 'scene', name: 'Pattern to scene', enabled: true, match: { kind: 'pattern', part: null }, action: { kind: 'program', channel: 16 }, output: 'iac-1' },
  { id: 'step', name: 'Step 1 fires a cue', enabled: false, match: { kind: 'step', part: null, step: 0 }, action: { kind: 'note', channel: 16, note: 60 }, output: null },
]))
