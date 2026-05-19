const express = require('express')
const cors = require('cors')
const path = require('path')
const { SSEManager } = require('./sse/manager')
const { createSSERoutes } = require('./routes/sse')
const { createAPIRoutes } = require('./routes/api')
const { createUploadRoutes, UPLOAD_DIR } = require('./routes/upload')
const { accessLogger } = require('./logger')

const app = express()
const PORT = process.env.PORT || 3000
const BODY_LIMIT = process.env.BODY_LIMIT || '25mb'
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['*']
const corsOptions = {
  origin(origin, callback) {
    if (!origin || ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true)
    }

    return callback(null, false)
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}

app.disable('x-powered-by')
app.use(cors(corsOptions))
app.options('*', cors(corsOptions))
app.use(accessLogger)
app.use('/api/upload', createUploadRoutes())
app.use(express.json({ limit: BODY_LIMIT }))
app.use(express.urlencoded({ extended: true, limit: BODY_LIMIT }))

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-XSS-Protection', '1; mode=block')
  next()
})

app.use(express.static(path.join(__dirname, '../www'), {
  maxAge: 0,
  etag: true,
  lastModified: true,
  setHeaders(res) {
    res.setHeader('Cache-Control', 'no-cache')
  },
}))

app.use('/uploads', express.static(UPLOAD_DIR, {
  immutable: true,
  maxAge: '30d',
  fallthrough: false,
}))

const sseManager = new SSEManager()

app.use('/sse', createSSERoutes(sseManager))
app.use('/api', createAPIRoutes(sseManager))

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../www/index.html'))
})

const server = app.listen(PORT, () => {
  server.keepAliveTimeout = 65000
  server.headersTimeout = 66000
  console.log(`SSE Server running on http://localhost:${PORT}`)
  console.log(`CORS allowed origins: ${ALLOWED_ORIGINS.join(', ')}`)
})

module.exports = { app, sseManager, server }
