import cors from 'cors'
import express from 'express'
import { getAllowedOrigins } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import routes from './routes/index.js'

export function createCorsOptions() {
  const allowedOrigins = getAllowedOrigins()
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(new Error('Origin tidak diizinkan oleh kebijakan CORS.'))
    },
  }
}

export function createApp() {
  const app = express()
  app.use(cors(createCorsOptions()))
  app.use(express.json({ limit: '1mb' }))
  app.use('/api', routes)
  app.use(notFoundHandler)
  app.use(errorHandler)
  return app
}
