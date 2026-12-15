import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, net, protocol, session } from 'electron'

// The static export links its assets from the root (/_next/...), which file:// can't resolve. A standard, secure
// scheme also gives the page a secure context (Web MIDI needs one) and its own localStorage.
const SCHEME = 'app'
const ORIGIN = `${SCHEME}://seqtrak`
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])

const root = path.join(app.getAppPath(), 'out')
const devUrl = app.isPackaged ? undefined : process.env.ELECTRON_START_URL

function serve(request) {
  const { pathname } = new URL(request.url)
  const file = path.join(root, decodeURIComponent(pathname === '/' ? '/index.html' : pathname))
  if (!file.startsWith(root + path.sep)) return new Response(null, { status: 404 })
  return net.fetch(pathToFileURL(file).toString())
}

const allowed = new Set(['midi', 'midiSysex'])
const ours = (url) => (devUrl ? url.startsWith(new URL(devUrl).origin) : url.startsWith(ORIGIN))

app.whenReady().then(() => {
  protocol.handle(SCHEME, serve)
  session.defaultSession.setPermissionRequestHandler((_wc, permission, done, details) =>
    done(allowed.has(permission) && ours(details.requestingUrl)),
  )
  session.defaultSession.setPermissionCheckHandler((_wc, permission, origin) => allowed.has(permission) && ours(origin))

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    title: 'seqtrak-translate',
    // Translation runs in the page's MIDI callback, and Parameter Request timeouts use timers. On macOS a covered
    // window counts as hidden, so throttling would stall pattern reads mid-performance.
    webPreferences: { backgroundThrottling: false },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.loadURL(devUrl ?? `${ORIGIN}/`)
})

// The window is the translator: with it closed nothing is listening, so quit rather than linger in the Dock.
app.on('window-all-closed', () => app.quit())
