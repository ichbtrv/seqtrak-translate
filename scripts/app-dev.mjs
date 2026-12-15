// Starts the Vite dev server, opens the desktop shell on it, and stops the server when the shell quits.
import { spawn } from 'node:child_process'
import { createServer } from 'vite'

const server = await createServer()
await server.listen()
server.printUrls()

const electron = spawn(new URL('../node_modules/.bin/electron', import.meta.url).pathname, ['.', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_START_URL: server.resolvedUrls.local[0] },
})
electron.on('exit', async (code) => {
  await server.close()
  process.exit(code ?? 0)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => electron.kill())
