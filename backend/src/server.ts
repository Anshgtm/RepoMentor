import express from 'express'
import cors from 'cors'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { env } from './config/env.js'
import { connectDatabase } from './services/database.js'
import { authRoutes } from './routes/auth.routes.js'
import { statusRoutes } from './routes/status.routes.js'
import { workspaceRoutes } from './routes/workspace.routes.js'
import { validateGithubConfiguration } from './services/integrations.js'

let initPromise: Promise<void> | null = null

function ensureInitialized() {
  if (!initPromise) {
    validateGithubConfiguration()
    initPromise = connectDatabase()
  }
  return initPromise
}

export function createApp(emit: (event: string, payload: unknown) => void = () => {}) {
  const app = express()
  app.use(cors({ origin: env.clientOrigin === '*' ? true : env.clientOrigin }))
  app.use(express.json({ limit: '2mb' }))
  app.use(async (_req, _res, next) => {
    try {
      await ensureInitialized()
      next()
    } catch (err) {
      next(err)
    }
  })
  app.use('/api', statusRoutes())
  app.use('/api/auth', authRoutes())
  app.use('/api/repository-workspaces', workspaceRoutes(emit))
  return app
}

let ioRef: Server | null = null
const app = createApp((event, payload) => {
  ioRef?.emit(event, payload)
})

if (!process.env.VERCEL) {
  ensureInitialized().then(() => {
    const httpServer = createServer()
    const io = new Server(httpServer, {
      cors: { origin: env.clientOrigin === '*' ? true : env.clientOrigin },
    })
    ioRef = io
    io.on('connection', (socket) =>
      socket.emit('connected', { message: 'Realtime workspace updates enabled.' })
    )
    httpServer.on('request', app)
    httpServer.listen(env.port, () =>
      console.log(`Repository guide API listening on ${env.port}`)
    )
  })
}

export default app
