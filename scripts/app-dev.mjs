// Starts `next dev`, opens the desktop shell on whatever URL it reports, and stops the dev server when the shell quits.
import { spawn } from 'node:child_process'

const bin = (name) => new URL(`../node_modules/.bin/${name}`, import.meta.url).pathname
const next = spawn(bin('next'), ['dev'], { stdio: ['ignore', 'pipe', 'inherit'] })
let electron

next.stdout.on('data', (chunk) => {
  process.stdout.write(chunk)
  const url = !electron && String(chunk).match(/Local:\s+(http:\/\/\S+)/)?.[1]
  if (!url) return
  electron = spawn(bin('electron'), ['.', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_START_URL: url },
  })
  electron.on('exit', (code) => {
    next.kill()
    process.exitCode = code ?? 0
  })
})
next.on('exit', (code) => {
  electron?.kill()
  if (!electron) process.exitCode = code ?? 1
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => (electron ?? next).kill())
