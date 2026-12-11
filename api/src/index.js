import 'dotenv/config'
import { createServer } from 'node:http'
import { createApp } from './app.js'
import { getDatabaseConfig, getJwtSecret, getPort } from './config/env.js'
import { createRealtimeServer } from './realtime/index.js'

getDatabaseConfig()
getJwtSecret()

const app = createApp()
const httpServer = createServer(app)
createRealtimeServer(httpServer)

const port = getPort()
httpServer.listen(port, () => {
  console.log(`GameEdu API berjalan di port ${port}.`)
})
