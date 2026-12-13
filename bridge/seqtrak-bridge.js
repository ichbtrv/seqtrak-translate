// Runs inside the bridge device's [node.script]. Receives clip edits from seqtrak-translate over HTTP and
// passes them to [js seqtrak-clip.js] as plain Max messages. Only Node built-ins: nothing to npm install.
const http = require('http')
const maxApi = require('max-api')

const PORT = 7477 // BRIDGE_PORT in src/core/bridge.ts

const forward = async (edit) => {
  // A pitch limits the removal to one Drum Rack pad, so one drum part's edit can't touch another's notes.
  const pitched = typeof edit.pitch === 'number'
  await maxApi.outlet('begin', edit.from, edit.span, edit.length ?? 0, pitched ? edit.pitch : 0, pitched ? 1 : 128)
  for (const n of edit.notes) await maxApi.outlet('note', n.pitch, n.start, n.duration, n.velocity)
  await maxApi.outlet('commit')
}

// Edits are applied one at a time, in the order they arrived.
let queue = Promise.resolve()

const server = http.createServer((req, res) => {
  // The app is served from another origin; it posts text/plain, so no preflight is needed.
  res.setHeader('Access-Control-Allow-Origin', '*')
  if (req.method !== 'POST') return res.end('{"ok":true}')
  let body = ''
  req.on('data', (chunk) => { body += chunk })
  req.on('end', () => {
    let edit
    try {
      edit = JSON.parse(body)
      if (typeof edit.from !== 'number' || typeof edit.span !== 'number' || !Array.isArray(edit.notes)) throw new Error('not a clip edit')
    } catch (e) {
      res.statusCode = 400
      return res.end(String(e.message))
    }
    queue = queue.then(() => forward(edit)).catch((e) => maxApi.post(`seqtrak bridge: ${e.message}`))
    res.end('{"ok":true}')
  })
})

server.on('error', (e) => maxApi.post(`seqtrak bridge: ${e.message} (is another bridge device running?)`, maxApi.POST_LEVELS.ERROR))
// Loopback only: nothing outside this Mac can reach the bridge.
server.listen(PORT, '127.0.0.1', () => maxApi.post(`seqtrak bridge listening on 127.0.0.1:${PORT}`))
