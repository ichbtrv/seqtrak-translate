import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { app, BrowserWindow } from 'electron'

const WIDTH = 1440
const out = new URL('../../docs/images/', import.meta.url).pathname
// Keep the seeded mappings out of the real app's storage.
app.setPath('userData', mkdtempSync(path.join(tmpdir(), 'seqtrak-screenshots-')))

const sx = (hex) => hex.split(' ').map((b) => parseInt(b, 16))
const step = (part, s, note) => sx(`F0 43 10 7F 1C 0C 70 0${part.toString(16)} 00 ${s.toString(16).padStart(2, '0')} ${note.toString(16)} 64 00 78 F7`)
const session = [
  sx('F0 43 10 7F 1C 0C 30 40 76 00 7C F7'),
  sx('F0 43 10 7F 1C 0C 01 10 27 00 F7'),
  ...[0, 4, 8, 12, 14].map((s) => step(0, s, 0x24)),
  ...[4, 12].map((s) => step(1, s, 0x26)),
  ...[2, 6, 10, 14].map((s) => step(3, s, 0x2a)),
  sx('F0 43 10 7F 1C 0C 30 50 0F 00 F7'),
  sx('F0 43 10 7F 1C 0C 30 51 0F 01 F7'),
  sx('F0 43 10 7F 1C 0C 30 57 0F 02 F7'),
  [0xc0, 3], [0xc1, 12], [0xc7, 40], [0xc8, 7], [0xca, 21],
  [0xfa],
  ...Array(24).fill([0xf8]),
  [0xb7, 74, 92], [0xb7, 71, 40], [0xb0, 7, 110], [0xb3, 10, 30],
  [0x93, 42, 70], [0x83, 42, 0], [0x91, 38, 96], [0x81, 38, 0], [0x97, 60, 100], [0x98, 67, 84], [0x90, 36, 118],
]

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    width: WIDTH,
    height: 900,
    enableLargerThanScreen: true,
    webPreferences: {
      preload: new URL('./fake-midi.cjs', import.meta.url).pathname,
      contextIsolation: false,
      sandbox: false,
      backgroundThrottling: false,
    },
  })
  const js = (code) => win.webContents.executeJavaScript(code)
  await win.loadURL(process.env.SCREENSHOT_URL)
  await js('document.fonts.ready')
  mkdirSync(out, { recursive: true })
  const save = async (name, rect) => writeFileSync(path.join(out, `${name}.png`), (await win.webContents.capturePage(rect)).toPNG())

  await save('connect', { x: 0, y: 0, width: WIDTH, height: 900 })
  await js("[...document.querySelectorAll('button')].find((b) => /connect midi/i.test(b.textContent)).click()")
  await wait(500)
  await js(`window.__seqtrak(${JSON.stringify(session)})`)
  await wait(500)

  const height = await js('document.documentElement.scrollHeight')
  win.setContentSize(WIDTH, height)
  await wait(500)
  await save('app', { x: 0, y: 0, width: WIDTH, height })
  const sections = await js(`[...document.querySelectorAll('section[aria-labelledby^="section-"]')].map((s) => {
    const r = s.getBoundingClientRect()
    return { name: document.getElementById(s.getAttribute('aria-labelledby')).textContent, x: r.x, y: r.y, width: r.width, height: r.height }
  })`)
  for (const s of sections) {
    const pad = 24
    await save(s.name.toLowerCase().replace(/\W+/g, '-'), {
      x: Math.max(0, Math.floor(s.x - pad)), y: Math.max(0, Math.floor(s.y - pad)),
      width: Math.min(WIDTH, Math.ceil(s.width + pad * 2)), height: Math.ceil(s.height + pad * 2),
    })
  }
  console.log(`screenshots: ${['connect', 'app', ...sections.map((s) => s.name)].join(', ')} → docs/images/`)
  app.quit()
})
