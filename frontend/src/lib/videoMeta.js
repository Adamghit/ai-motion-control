export const LIMITS = { maxMB: 200, maxSec: 180 }

export function validateFile(file) {
  if (!/\.(mp4|mov|webm)$/i.test(file.name) && !file.type.startsWith('video/'))
    return 'Format belum didukung. Pakai MP4, MOV, atau WEBM.'
  if (file.size > LIMITS.maxMB * 1048576) return `Ukuran maksimal ${LIMITS.maxMB} MB.`
  return null
}

const COMMON = [['9:16', 9 / 16], ['16:9', 16 / 9], ['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['4:3', 4 / 3]]
const gcd = (a, b) => (b ? gcd(b, a % b) : a)

export function ratioLabel(w, h) {
  const r = w / h
  const hit = COMMON.find(([, v]) => Math.abs(v - r) < 0.02)
  if (hit) return hit[0]
  const g = gcd(w, h)
  return `${w / g}:${h / g}`
}

function estimateFps(video) {
  return new Promise((resolve) => {
    if (!('requestVideoFrameCallback' in video)) return resolve(null)
    const times = []
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      video.pause()
      video.currentTime = 0
      const d = times.slice(1).map((t, i) => t - times[i]).filter((x) => x > 0).sort((a, b) => a - b)
      resolve(d.length >= 5 ? Math.round(1 / d[Math.floor(d.length / 2)]) : null)
    }
    const tick = (_, m) => {
      times.push(m.mediaTime)
      if (times.length < 20) video.requestVideoFrameCallback(tick)
      else finish()
    }
    video.muted = true
    video.play().then(() => video.requestVideoFrameCallback(tick)).catch(finish)
    setTimeout(finish, 3000)
  })
}

export function readMeta(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.preload = 'metadata'
    v.playsInline = true
    v.onerror = () => reject(new Error('Video tidak bisa dibaca. Coba file lain.'))
    v.onloadeddata = async () => {
      const fps = await estimateFps(v)
      resolve({
        duration: v.duration,
        width: v.videoWidth,
        height: v.videoHeight,
        ratio: ratioLabel(v.videoWidth, v.videoHeight),
        fps,
      })
    }
    v.src = url
  })
}
