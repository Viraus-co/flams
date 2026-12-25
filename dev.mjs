import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const frontend = 'http://localhost:5861'
const backend = 'http://127.0.0.1:8010'
const python = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'

const services = [
  {
    url: backend + '/openapi.json',
    identify: async (response) => (await response.json()).info?.title === 'Flams',
    directory: 'sunucu',
    executable: join(root, 'sunucu', '.venv', python),
    args: ['-m', 'uvicorn', 'app.main:create_app', '--factory', '--port', '8010'],
    setup: 'Önce README’deki Python ortamı kurulumunu tamamla.',
  },
  {
    url: frontend,
    identify: async (response) => (await response.text()).includes('<title>Flams'),
    directory: 'istemci',
    executable: process.execPath,
    args: [join(root, 'istemci', 'node_modules', 'vite', 'bin', 'vite.js')],
    setup: 'Önce npm --prefix istemci ci komutunu çalıştır.',
  },
]

async function isRunning({ url, identify }) {
  let response
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(2000) })
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
    throw new Error(`${url} kontrol edilemedi. Bu adresteki uygulamayı kontrol et.`)
  }
  if (response.ok && await identify(response).catch(() => false)) return true
  throw new Error(`${url} adresi başka bir uygulamaya yanıt veriyor.`)
}

const children = new Set()
let stopping = false

function stop(exitCode) {
  if (stopping) return
  stopping = true
  process.exitCode = exitCode
  for (const child of children) child.kill()
}

try {
  const running = await Promise.all(services.map(isRunning))
  const pending = services.filter((_, index) => !running[index])
  for (const service of pending) {
    if (!existsSync(service.executable) || (service.directory === 'istemci' && !existsSync(service.args[0]))) {
      throw new Error(service.setup)
    }
  }
  if (!pending.length) console.log(`Flams zaten çalışıyor: ${frontend}`)
  process.once('SIGINT', () => stop(0))
  process.once('SIGTERM', () => stop(0))
  for (const { directory, executable, args } of pending) {
    const child = spawn(executable, args, { cwd: join(root, directory), stdio: 'inherit' })
    children.add(child)
    child.once('error', (error) => {
      console.error(`${directory} başlatılamadı: ${error.message}`)
      stop(1)
    })
    child.once('exit', (code) => {
      children.delete(child)
      if (!stopping) stop(code ?? 1)
    })
  }
} catch (error) {
  console.error(error.message)
  stop(1)
}
