const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const express = require('express')

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads')
const UPLOAD_LIMIT = process.env.UPLOAD_LIMIT || '25mb'

function safeFileName(name) {
  const fallback = 'file'
  const base = path.basename(name || fallback).replace(/[^\w.\-()\u4e00-\u9fa5]+/g, '_')
  return base || fallback
}

function createUploadRoutes() {
  const router = express.Router()

  router.post('/', express.raw({ type: '*/*', limit: UPLOAD_LIMIT }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'file body is required' })
    }

    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true })

    const originalName = safeFileName(decodeURIComponent(req.get('x-file-name') || 'file'))
    const ext = path.extname(originalName)
    const stem = path.basename(originalName, ext)
    const id = crypto.randomUUID()
    const storedName = `${Date.now()}-${id}-${stem.slice(0, 80)}${ext}`
    const uploadPath = path.join(UPLOAD_DIR, storedName)

    await fs.promises.writeFile(uploadPath, req.body)

    res.status(201).json({
      name: originalName,
      type: req.get('content-type') || 'application/octet-stream',
      size: req.body.length,
      url: `/uploads/${encodeURIComponent(storedName)}`,
    })
  })

  return router
}

module.exports = { createUploadRoutes, UPLOAD_DIR, UPLOAD_LIMIT }
