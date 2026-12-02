/** Runs the local API and Vite together, forwarding signals. `npm run dev:local`. */
import { spawn, type ChildProcess } from 'node:child_process'

const extra = process.argv.slice(2)
const kids: ChildProcess[] = [
  spawn('npx', ['tsx', 'scripts/dev-local.ts', ...extra], { stdio: 'inherit' }),
  spawn('npx', ['vite'], { stdio: 'inherit' }),
]
let closing = false
const stop = (sig: NodeJS.Signals = 'SIGTERM') => {
  if (closing) return
  closing = true
  kids.forEach((k) => k.kill(sig))
}
process.on('SIGINT', () => stop('SIGINT'))
process.on('SIGTERM', () => stop('SIGTERM'))
kids.forEach((k) =>
  k.on('exit', (code) => {
    stop()
    process.exitCode = process.exitCode ?? code ?? 0
  }),
)
