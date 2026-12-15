// Builds the app, serves the build, and has Electron capture the README screenshots into docs/images/.
import { spawn } from 'node:child_process'
import { build, preview } from 'vite'

await build({ logLevel: 'warn' })
const server = await preview({ preview: { port: 0 } })
const electron = spawn(
  new URL('../../node_modules/.bin/electron', import.meta.url).pathname,
  [new URL('./capture.mjs', import.meta.url).pathname],
  { stdio: 'inherit', env: { ...process.env, SCREENSHOT_URL: server.resolvedUrls.local[0] } },
)
electron.on('exit', async (code) => {
  await server.close()
  process.exit(code ?? 1)
})
