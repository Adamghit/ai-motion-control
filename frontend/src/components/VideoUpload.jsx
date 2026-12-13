import { useRef, useState } from 'react'
import { LIMITS, readMeta, validateFile } from '../lib/videoMeta.js'

export default function VideoUpload({ onMeta }) {
  const input = useRef(null)
  const [file, setFile] = useState(null)
  const [url, setUrl] = useState('')
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const clear = () => {
    if (url) URL.revokeObjectURL(url)
    setFile(null); setUrl(''); setMeta(null); setError(''); onMeta(null)
    if (input.current) input.current.value = ''
  }

  const pick = async (f) => {
    if (!f) return
    clear()
    const bad = validateFile(f)
    if (bad) return setError(bad)
    const u = URL.createObjectURL(f)
    setBusy(true)
    try {
      const m = await readMeta(u)
      if (m.duration > LIMITS.maxSec) {
        URL.revokeObjectURL(u)
        setBusy(false)
        return setError(`Durasi maksimal ${LIMITS.maxSec} detik. Video ini ${Math.round(m.duration)} detik.`)
      }
      setFile(f); setUrl(u); setMeta(m); onMeta({ file: f, name: f.name, ...m })
    } catch (e) {
      URL.revokeObjectURL(u)
      setError(e.message)
    }
    setBusy(false)
  }

  return (
    <div>
      <input ref={input} type="file" accept="video/*,.mov" hidden onChange={(e) => pick(e.target.files[0])} />
      {!file && (
        <div
          className={'drop' + (over ? ' over' : '')}
          onDragOver={(e) => { e.preventDefault(); setOver(true) }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]) }}
        >
          <p className="drop-title">{busy ? 'Membaca video…' : 'Taruh video referensi di sini'}</p>
          <p className="muted">MP4, MOV, atau WEBM. Maks {LIMITS.maxMB} MB dan {LIMITS.maxSec} detik.</p>
          <button className="btn" onClick={() => input.current.click()} disabled={busy}>Pilih dari HP</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {file && (
        <div className="preview">
          <video src={url} controls playsInline />
          <dl className="readout">
            <div><dt>Durasi</dt><dd>{meta.duration.toFixed(1)} dtk</dd></div>
            <div><dt>Resolusi</dt><dd>{meta.width}×{meta.height}</dd></div>
            <div><dt>Rasio</dt><dd>{meta.ratio}</dd></div>
            <div><dt>FPS</dt><dd>{meta.fps ? `~${meta.fps}` : 'belum terbaca'}</dd></div>
          </dl>
          <p className="muted">FPS masih perkiraan dari browser. Nilai pasti dari FFmpeg datang di Fase 2.</p>
          <div className="row">
            <button className="btn ghost" onClick={() => input.current.click()}>Ganti video</button>
            <button className="btn ghost" onClick={clear}>Hapus</button>
          </div>
        </div>
      )}
    </div>
  )
}
