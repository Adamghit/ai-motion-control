import { useState } from 'react'

const STATUS = { ok: 'Jelas', uncertain: 'Kurang yakin', unavailable: 'Tidak terbaca' }
const ROWS = [
  ['pose_start', 'Pose awal'], ['main_motion', 'Gerakan utama'], ['pose_end', 'Pose akhir'],
  ['expression', 'Ekspresi'], ['direction', 'Arah'], ['speed', 'Kecepatan'],
  ['camera', 'Kamera'], ['transition', 'Transisi'],
]
const sec = (s) => s.toFixed(1) + ' dtk'

export default function MotionTimeline({ dna, onRetry, busy }) {
  const [raw, setRaw] = useState(false)
  const [copied, setCopied] = useState(false)
  const total = dna.video.duration
  const pct = (v) => (v / total) * 100 + '%'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(dna, null, 2))
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
  }

  return (
    <section className="card">
      <h2>Motion DNA</h2>
      {dna.summary && <p>{dna.summary}</p>}
      {dna.camera_overall && <p className="muted">Kamera secara umum: {dna.camera_overall}</p>}
      <p className="muted">
        {dna.segments.length} segmen, dibaca oleh {dna.model}. Info video dari browser (FPS perkiraan).
      </p>

      <div className="bar" role="img" aria-label="Linimasa gerakan">
        {dna.gaps.map((g, i) => (
          <span key={'g' + i} className="seg gap" style={{ left: pct(g.start), width: pct(g.end - g.start) }} />
        ))}
        {dna.segments.map((s) => (
          <span key={s.id} className={'seg ' + s.status} style={{ left: pct(s.start), width: pct(s.end - s.start) }}>
            {s.id}
          </span>
        ))}
      </div>
      <div className="legend">
        <span className="dot ok" /> Jelas <span className="dot uncertain" /> Kurang yakin <span className="dot unavailable" /> Tidak terbaca <span className="dot gap" /> Tidak tercakup
      </div>

      {dna.gaps.length > 0 && (
        <p className="warn">
          Bagian ini tidak tercakup analisis: {dna.gaps.map((g) => `${sec(g.start)} sampai ${sec(g.end)}`).join(', ')}.
        </p>
      )}

      {dna.segments.map((s) => (
        <article key={s.id} className={'segcard ' + s.status}>
          <header>
            <strong>Segmen {s.id}</strong>
            <span>{sec(s.start)} sampai {sec(s.end)}</span>
            <em>{STATUS[s.status]}</em>
          </header>
          <dl>
            {ROWS.map(([k, label]) => (
              <div key={k}>
                <dt>{label}</dt>
                <dd className={s[k] ? '' : 'muted'}>{s[k] || 'tidak terbaca'}</dd>
              </div>
            ))}
          </dl>
          {s.note && <p className="muted">Catatan: {s.note}</p>}
        </article>
      ))}

      <div className="row">
        <button className="btn ghost" onClick={onRetry} disabled={busy}>Analisis ulang</button>
        <button className="btn ghost" onClick={() => setRaw(!raw)}>{raw ? 'Tutup JSON' : 'Lihat JSON'}</button>
        <button className="btn ghost" onClick={copy}>{copied ? 'Tersalin' : 'Salin JSON'}</button>
      </div>
      {raw && <pre className="json">{JSON.stringify(dna, null, 2)}</pre>}
    </section>
  )
}
