// Builds bridge/SEQTRAK Bridge.amxd, a Max MIDI Effect that passes MIDI through and loads the two bridge scripts
// that sit next to it. An .amxd is a small chunked header ("ampf", device type "mmmm" = MIDI effect, "meta",
// "ptch") followed by the patcher JSON.
import { writeFileSync } from 'node:fs'

const box = (id, text, inlets, outlets, x, y, width) => ({
  box: { id, maxclass: 'newobj', text, numinlets: inlets, numoutlets: outlets, outlettype: Array(outlets).fill(''), patching_rect: [x, y, width, 22] },
})
const line = (from, to) => ({ patchline: { source: [from, 0], destination: [to, 0] } })

const patcher = {
  patcher: {
    fileversion: 1,
    appversion: { major: 8, minor: 6, revision: 0, architecture: 'x64', modernui: 1 },
    classnamespace: 'box',
    rect: [100, 100, 520, 260],
    openinpresentation: 0,
    boxes: [
      box('midiin', 'midiin', 1, 1, 20, 20, 60),
      box('midiout', 'midiout', 1, 0, 20, 160, 60),
      box('server', 'node.script seqtrak-bridge.js @autostart 1', 1, 2, 120, 20, 300),
      box('clip', 'js seqtrak-clip.js', 1, 0, 120, 160, 140),
    ],
    lines: [line('midiin', 'midiout'), line('server', 'clip')],
    dependency_cache: [],
    autosave: 0,
  },
}

const chunk = (tag, payload) => {
  const size = Buffer.alloc(4)
  size.writeUInt32LE(payload.length)
  return Buffer.concat([Buffer.from(tag, 'ascii'), size, payload])
}
const json = Buffer.from(JSON.stringify(patcher, null, 2) + '\n\0', 'utf8')
const amxd = Buffer.concat([
  chunk('ampf', Buffer.from('mmmm', 'ascii')),
  chunk('meta', Buffer.alloc(4)),
  chunk('ptch', json),
])
writeFileSync(new URL('../bridge/SEQTRAK Bridge.amxd', import.meta.url), amxd)
