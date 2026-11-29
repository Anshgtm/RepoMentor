import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DATA_DIR = process.env.VERCEL
  ? '/tmp/.repomentor-data'
  : path.resolve(__dirname, '../../../.repomentor-data')

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true })
  }
}

export function readJsonStore<T>(filename: string, fallback: T): T {
  try {
    ensureDataDir()
    const filePath = path.join(DATA_DIR, filename)
    if (!fs.existsSync(filePath)) return fallback
    const raw = fs.readFileSync(filePath, 'utf-8')
    if (!raw.trim()) return fallback
    return JSON.parse(raw) as T
  } catch (err) {
    console.warn(`Unable to read ${filename} store:`, err)
    return fallback
  }
}

export function writeJsonStore<T>(filename: string, data: T): void {
  try {
    ensureDataDir()
    const filePath = path.join(DATA_DIR, filename)
    const tmpPath = `${filePath}.tmp`
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
    fs.renameSync(tmpPath, filePath)
  } catch (err) {
    console.warn(`Unable to write ${filename} store:`, err)
  }
}
