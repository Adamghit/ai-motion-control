const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const MIME = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' }

export const apiConfigured = Boolean(API)

// Mengirim video mentah ke server, info video dikirim lewat header X-Meta.
export async function analyzeVideo(file, meta) {
  if (!API) throw new Error('Alamat server belum diatur (VITE_API_URL).')
  const ext = file.name.split('.').pop().toLowerCase()
  const type = file.type && file.type.startsWith('video/') ? file.type : MIME[ext]
  if (!type) throw new Error('Format video tidak dikenali.')

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 180000)
  try {
    const res = await fetch(API + '/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': type,
        'X-Meta': JSON.stringify({
          duration: meta.duration,
          width: meta.width,
          height: meta.height,
          ratio: meta.ratio,
          fps: meta.fps,
        }),
      },
      body: file,
      signal: ctrl.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || `Server menjawab error ${res.status}.`)
    return data
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Analisis terlalu lama. Coba video yang lebih pendek.')
    if (e instanceof TypeError) throw new Error('Tidak bisa menghubungi server. Cek koneksi internet.')
    throw e
  } finally {
    clearTimeout(timer)
  }
}
