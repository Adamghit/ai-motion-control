import { useEffect, useState } from 'react'
import VideoUpload from './components/VideoUpload.jsx'

const API = import.meta.env.VITE_API_URL || ''
const STEPS = ['Upload video', 'Analisis gerakan', 'Upload model', 'Outfit', 'Latar', 'Durasi', 'Pilih generator', 'Buat prompt', 'Bandingkan gerakan', 'Export']
const MENU = [
  ['dashboard', 'Dashboard'], ['analyzer', 'Motion Analyzer'], ['model', 'Model Reference'], ['background', 'Background Studio'],
  ['prompt', 'Prompt Generator'], ['compare', 'Motion Comparison'], ['history', 'Project History'], ['settings', 'Settings'],
]
const PHASE = { model: 3, background: 3, prompt: 4, compare: 5, history: 6, settings: 6 }

function BackendStatus() {
  const [s, setS] = useState(API ? 'cek' : 'off')
  useEffect(() => {
    if (!API) return
    fetch(API + '/api/health').then((r) => setS(r.ok ? 'on' : 'off')).catch(() => setS('off'))
  }, [])
  const text = { cek: 'Memeriksa backend…', on: 'Backend terhubung', off: 'Backend NOT CONNECTED' }[s]
  return <span className={'pill ' + s}>{text}</span>
}

function Locked({ phase, title }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <p className="pill off">NOT CONNECTED</p>
      <p className="muted">Fitur ini dikerjakan di Fase {phase}. Belum ada yang berjalan di sini.</p>
    </section>
  )
}

export default function App() {
  const [page, setPage] = useState('dashboard')
  const [video, setVideo] = useState(null)

  return (
    <div className="app">
      <header className="top">
        <div>
          <strong className="brand">AI MOTION CONTROL</strong>
          <span className="by">by DIGITAL PRENEUR</span>
        </div>
        <BackendStatus />
      </header>
      <nav className="menu" aria-label="Menu utama">
        {MENU.map(([id, label]) => (
          <button key={id} className={page === id ? 'on' : ''} onClick={() => setPage(id)}>{label}</button>
        ))}
      </nav>

      <main>
        {page === 'dashboard' && (
          <section className="card hero">
            <h1>Ubah video referensi jadi prompt gerakan</h1>
            <p>Unggah video, kenali gerakannya, lalu buat prompt tanpa suara untuk AI video generator pilihanmu.</p>
            <button className="btn" onClick={() => setPage('analyzer')}>Mulai proyek baru</button>
            <p className="muted">Fase 1 aktif: upload dan preview video. Analisis gerakan menyusul di Fase 2.</p>
          </section>
        )}

        {page === 'analyzer' && (
          <>
            <ol className="steps" aria-label="Langkah proyek">
              {STEPS.map((s, i) => (
                <li key={s} className={i === 0 ? 'now' : 'lock'}>{i + 1}. {s}</li>
              ))}
            </ol>
            <section className="card">
              <h2>Upload video</h2>
              <VideoUpload onMeta={setVideo} />
              <button className="btn" disabled>Analisis Motion DNA (Fase 2)</button>
              {video && <p className="muted">Siap dianalisis nanti: {video.name}</p>}
            </section>
          </>
        )}

        {PHASE[page] && <Locked phase={PHASE[page]} title={MENU.find((m) => m[0] === page)[1]} />}
      </main>
    </div>
  )
}
