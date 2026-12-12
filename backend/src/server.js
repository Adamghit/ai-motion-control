import express from 'express'
import cors from 'cors'
import multer from 'multer'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { probeVideo } from './video-processing/probe.js'
import { analyzeMotion } from './motion-analyzer/index.js'

const MAX_MB = 50
const MAX_SEC = 60
const MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }

const app = express()
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || true }))
app.use(express.json({ limit: '1mb' }))

// File upload disimpan sementara di folder temp, lalu dihapus setelah selesai.
const upload = multer({ dest: tmpdir(), limits: { fileSize: MAX_MB * 1048576, files: 1 } })

// Server gratis lemah, jadi satu analisis dalam satu waktu.
let busy = false

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, phase: 2, geminiKey: Boolean(process.env.GEMINI_API_KEY) }),
)

app.post('/api/analyze', upload.single('video'), async (req, res) => {
  const file = req.file
  if (!file) return res.status(400).json({ error: 'Video belum dikirim.' })

  if (busy) {
    await rm(file.path, { force: true })
    return res.status(429).json({ error: 'Server sedang menganalisis video lain. Coba lagi sebentar.' })
  }
  busy = true

  try {
    const ext = file.originalname.split('.').pop().toLowerCase()
    const mimeType = file.mimetype?.startsWith('video/') ? file.mimetype : MIME[ext]
    if (!mimeType) return res.status(400).json({ error: 'Format belum didukung. Pakai MP4, MOV, atau WEBM.' })

    let meta
    try {
      meta = await probeVideo(file.path)
    } catch {
      return res.status(400).json({ error: 'Video tidak bisa dibaca. Coba file lain.' })
    }
    if (meta.duration > MAX_SEC) {
      return res.status(400).json({ error: `Durasi maksimal ${MAX_SEC} detik. Video ini ${Math.round(meta.duration)} detik.` })
    }

    const dna = await analyzeMotion({ path: file.path, mimeType, meta })
    res.json(dna)
  } catch (e) {
    console.error('Analisis gagal:', e.message)
    res.status(500).json({ error: String(e.message).slice(0, 300) })
  } finally {
    busy = false
    await rm(file.path, { force: true })
  }
})

app.use((err, _req, res, _next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: `Ukuran maksimal ${MAX_MB} MB.` })
  }
  console.error(err.message)
  res.status(500).json({ error: 'Terjadi kesalahan di server.' })
})

const port = process.env.PORT || 8080
app.listen(port, () => console.log('Backend jalan di port ' + port))
